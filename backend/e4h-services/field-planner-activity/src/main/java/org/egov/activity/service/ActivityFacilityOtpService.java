package org.egov.activity.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.Facility;
import org.egov.activity.web.models.otp.*;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * OTP sent to the POC of an activity facility's health facility ({@code facility_details.pocContact}).
 *
 * <p>Like amc-scheduler-service, the code itself is created and checked by egov-otp and the SMS goes
 * through egov-notification-sms. egov-otp has no rate limit or try counter, so those live in Redis,
 * per activity facility:
 * <ul>
 *   <li>{@code cooldown}: set for {@code resendAfterSeconds} after each send, blocks the next one;</li>
 *   <li>{@code sends}: sends in the current window, capped at {@code maxSends};</li>
 *   <li>{@code active}: present while the last OTP is still valid; its absence means expired;</li>
 *   <li>{@code attempts}: validation tries on the current OTP, capped at {@code maxAttempts}.</li>
 * </ul>
 * The egov-otp identity is the activity facility id, so an OTP sent for one activity facility
 * cannot validate another one, even when both share the same POC.
 */
@Service
@Slf4j
public class ActivityFacilityOtpService {

    public static final String OTP_RESEND_TOO_SOON = "OTP_RESEND_TOO_SOON";
    public static final String OTP_SEND_LIMIT_REACHED = "OTP_SEND_LIMIT_REACHED";
    public static final String OTP_INVALID = "OTP_INVALID";
    public static final String OTP_EXPIRED = "OTP_EXPIRED";
    public static final String OTP_TOO_MANY_ATTEMPTS = "OTP_TOO_MANY_ATTEMPTS";

    static final String POC_CONTACT_KEY = "pocContact";
    private static final String KEY_PREFIX = "activity:otp:";
    private static final Pattern DEFAULT_OTP_FORMAT = Pattern.compile("\\d{4}");

    private final ActivityService activityService;
    private final ActivityConfiguration config;
    private final Producer producer;
    private final RestTemplate restTemplate;
    private final StringRedisTemplate redis;

    @Autowired
    public ActivityFacilityOtpService(ActivityService activityService, ActivityConfiguration config, Producer producer,
                                      RestTemplate restTemplate, RedisConnectionFactory redisConnectionFactory) {
        // Plain string values so INCR works; the shared RedisTemplate bean JSON-encodes values.
        this(activityService, config, producer, restTemplate, new StringRedisTemplate(redisConnectionFactory));
    }

    ActivityFacilityOtpService(ActivityService activityService, ActivityConfiguration config, Producer producer,
                               RestTemplate restTemplate, StringRedisTemplate redis) {
        this.activityService = activityService;
        this.config = config;
        this.producer = producer;
        this.restTemplate = restTemplate;
        this.redis = redis;
        if (config.isDefaultOtpEnabled()) {
            if (config.getDefaultOtp() == null || !DEFAULT_OTP_FORMAT.matcher(config.getDefaultOtp()).matches()) {
                throw new IllegalStateException("activity.otp.default.value must be 4 digits when activity.otp.default.enabled=true");
            }
            log.warn("Default OTP mode is ON: no SMS is sent and every activity facility OTP is the default code");
        }
    }

    /** Used by both _generate-otp and _resend-otp: same checks, same rate limit. */
    public OtpGenerateResponse sendOtp(ActivityFacilityOtpRequest request) {
        String activityFacilityId = request.getActivityFacilityId().trim();
        ActivityFacility activityFacility = fetchActivityFacility(request);
        String mobileNumber = resolvePocContact(activityFacility);
        String maskedMobile = maskMobile(mobileNumber);

        String cooldownKey = key(activityFacilityId, "cooldown");
        Boolean cooldownSet = redis.opsForValue().setIfAbsent(cooldownKey, "1",
                Duration.ofSeconds(config.getOtpResendAfterSeconds()));
        if (!Boolean.TRUE.equals(cooldownSet)) {
            log.info("OTP send refused for activityFacilityId={}: resend cooldown still running", activityFacilityId);
            return rateLimited(OTP_RESEND_TOO_SOON, maskedMobile, remainingSeconds(cooldownKey));
        }

        String sendsKey = key(activityFacilityId, "sends");
        Long sends = redis.opsForValue().increment(sendsKey);
        if (sends != null && sends == 1L) {
            redis.expire(sendsKey, Duration.ofSeconds(config.getOtpSendWindowSeconds()));
        }
        if (sends != null && sends > config.getOtpMaxSends()) {
            log.info("OTP send refused for activityFacilityId={}: {} sends in the current window", activityFacilityId, sends - 1);
            redis.opsForValue().decrement(sendsKey);
            return rateLimited(OTP_SEND_LIMIT_REACHED, maskedMobile, remainingSeconds(sendsKey));
        }

        // Default OTP mode: the code is the configured default, so egov-otp and the SMS are skipped.
        // Expiry, try counter and rate limit still apply, so the flow behaves as in production.
        String otp = null;
        if (!config.isDefaultOtpEnabled()) {
            try {
                otp = createOtp(activityFacilityId, activityFacility.getTenantId(), request.getRequestInfo());
            } catch (RuntimeException e) {
                // Nothing was sent: do not charge this call against the caller's limits.
                redis.delete(cooldownKey);
                redis.opsForValue().decrement(sendsKey);
                throw e;
            }
        }

        Duration expiry = Duration.ofSeconds(config.getOtpExpirySeconds());
        redis.opsForValue().set(key(activityFacilityId, "active"), "1", expiry);
        redis.delete(key(activityFacilityId, "attempts"));

        if (otp != null) {
            sendSms(mobileNumber, otp);
            log.info("OTP sent for activityFacilityId={} to {}", activityFacilityId, maskedMobile);
        } else {
            log.info("Default OTP issued for activityFacilityId={}; no SMS sent", activityFacilityId);
        }

        return OtpGenerateResponse.builder()
                .sent(true)
                .maskedMobile(maskedMobile)
                .resendAfterSeconds(config.getOtpResendAfterSeconds())
                .build();
    }

    public OtpValidateResponse validateOtp(ActivityFacilityOtpRequest request) {
        if (StringUtils.isBlank(request.getOtp())) {
            throw new CustomException("OTP_REQUIRED", "otp is mandatory");
        }
        String activityFacilityId = request.getActivityFacilityId().trim();
        ActivityFacility activityFacility = fetchActivityFacility(request);

        String activeKey = key(activityFacilityId, "active");
        if (!Boolean.TRUE.equals(redis.hasKey(activeKey))) {
            log.info("OTP validation for activityFacilityId={}: no active OTP (expired or never sent)", activityFacilityId);
            return invalid(OTP_EXPIRED, 0);
        }

        String attemptsKey = key(activityFacilityId, "attempts");
        Long attempts = redis.opsForValue().increment(attemptsKey);
        if (attempts != null && attempts == 1L) {
            long ttl = remainingSeconds(activeKey);
            redis.expire(attemptsKey, Duration.ofSeconds(ttl > 0 ? ttl : config.getOtpExpirySeconds()));
        }
        int maxAttempts = config.getOtpMaxAttempts();
        long used = attempts != null ? attempts : maxAttempts + 1L;
        if (used > maxAttempts) {
            log.info("OTP validation for activityFacilityId={} refused: too many tries", activityFacilityId);
            return invalid(OTP_TOO_MANY_ATTEMPTS, 0);
        }

        boolean valid = checkOtp(activityFacilityId, activityFacility.getTenantId(), request.getOtp().trim(), request.getRequestInfo());
        if (valid) {
            // One-time code: it cannot be reused once accepted.
            redis.delete(List.of(activeKey, attemptsKey));
            log.info("OTP validated for activityFacilityId={}", activityFacilityId);
            return OtpValidateResponse.builder().valid(true).build();
        }

        int remaining = (int) Math.max(0, maxAttempts - used);
        log.info("Wrong OTP for activityFacilityId={}, {} tries left", activityFacilityId, remaining);
        return invalid(remaining == 0 ? OTP_TOO_MANY_ATTEMPTS : OTP_INVALID, remaining);
    }

    /** Scoped search: the caller only reaches activity facilities they can already see. */
    private ActivityFacility fetchActivityFacility(ActivityFacilityOtpRequest request) {
        String tenantId = StringUtils.isNotBlank(request.getTenantId())
                ? request.getTenantId()
                : request.getRequestInfo().getUserInfo() != null ? request.getRequestInfo().getUserInfo().getTenantId() : null;
        if (StringUtils.isBlank(tenantId)) {
            throw new CustomException("TENANT_ID", "Tenant ID is mandatory");
        }
        ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                .requestInfo(request.getRequestInfo())
                .criteria(ActivityFacilitySearchCriteria.builder()
                        .ids(List.of(request.getActivityFacilityId().trim()))
                        .tenantId(tenantId)
                        .build())
                .build();
        List<ActivityFacility> found = activityService.searchActivityFacility(searchRequest, 1, 0, tenantId, false, null);
        if (found == null || found.isEmpty() || found.get(0) == null) {
            throw new CustomException("ACTIVITY_FACILITY_NOT_FOUND",
                    "Activity facility not found: " + request.getActivityFacilityId());
        }
        return found.get(0);
    }

    static String resolvePocContact(ActivityFacility activityFacility) {
        Facility facility = activityFacility.getFacility();
        if (facility == null) {
            throw new CustomException("FACILITY_NOT_FOUND",
                    "No facility linked to activity facility " + activityFacility.getId());
        }
        Map<String, Object> details = facility.getFacilityDetails();
        Object pocContact = details != null ? details.get(POC_CONTACT_KEY) : null;
        String mobile = pocContact != null ? pocContact.toString().replaceAll("\\s+", "") : null;
        if (StringUtils.isBlank(mobile)) {
            throw new CustomException("POC_CONTACT_NOT_FOUND",
                    "facility_details.pocContact is missing for facility " + facility.getFacilityId());
        }
        return mobile;
    }

    static String maskMobile(String mobile) {
        if (mobile == null || mobile.length() <= 4) {
            return mobile;
        }
        return "*".repeat(mobile.length() - 4) + mobile.substring(mobile.length() - 4);
    }

    private String createOtp(String identity, String tenantId, RequestInfo requestInfo) {
        EgovOtpRequest body = EgovOtpRequest.builder()
                .requestInfo(requestInfo)
                .otp(EgovOtp.builder().identity(identity).tenantId(tenantId).build())
                .build();
        EgovOtpResponse response;
        try {
            response = restTemplate.postForObject(config.getOtpServiceHost() + config.getOtpServiceCreateUrl(),
                    body, EgovOtpResponse.class);
        } catch (RestClientException e) {
            log.error("egov-otp _create failed for identity={}", identity, e);
            throw new CustomException("OTP_GENERATION_FAILED", "Error occurred while generating OTP");
        }
        if (response == null || response.getOtp() == null || StringUtils.isBlank(response.getOtp().getOtp())) {
            throw new CustomException("OTP_GENERATION_FAILED", "Error occurred while generating OTP");
        }
        return response.getOtp().getOtp();
    }

    /** egov-otp answers a wrong or expired code with a 4xx; anything else is a real failure. */
    private boolean checkOtp(String identity, String tenantId, String otp, RequestInfo requestInfo) {
        if (config.isDefaultOtpEnabled()) {
            return otp.equals(config.getDefaultOtp());
        }
        EgovOtpRequest body = EgovOtpRequest.builder()
                .requestInfo(requestInfo)
                .otp(EgovOtp.builder().identity(identity).tenantId(tenantId).otp(otp).build())
                .build();
        try {
            EgovOtpResponse response = restTemplate.postForObject(
                    config.getOtpServiceHost() + config.getOtpServiceValidateUrl(), body, EgovOtpResponse.class);
            return response != null && response.getOtp() != null && response.getOtp().isValidationSuccessful();
        } catch (HttpClientErrorException e) {
            log.info("egov-otp rejected the OTP for identity={}: {}", identity, e.getStatusCode());
            return false;
        } catch (RestClientException e) {
            log.error("egov-otp _validate failed for identity={}", identity, e);
            throw new CustomException("OTP_VALIDATION_FAILED", "Error occurred while validating OTP");
        }
    }

    private void sendSms(String mobileNumber, String otp) {
        if (!config.isSmsEnabled()) {
            log.info("SMS notification is disabled. Skipping OTP SMS for {}", maskMobile(mobileNumber));
            return;
        }
        long minutes = Math.max(1, config.getOtpExpirySeconds() / 60);
        String message = config.getOtpSmsTemplate()
                .replace("{otp}", otp)
                .replace("{minutes}", String.valueOf(minutes));
        producer.push(config.getSmsNotificationTopic(),
                SmsRequest.builder().mobileNumber(mobileNumber).message(message).build());
    }

    private long remainingSeconds(String key) {
        Long ttl = redis.getExpire(key);
        return ttl != null && ttl > 0 ? ttl : 0;
    }

    private static OtpGenerateResponse rateLimited(String errorCode, String maskedMobile, long waitSeconds) {
        return OtpGenerateResponse.builder()
                .sent(false)
                .errorCode(errorCode)
                .maskedMobile(maskedMobile)
                .resendAfterSeconds(waitSeconds)
                .build();
    }

    private static OtpValidateResponse invalid(String errorCode, int remainingAttempts) {
        return OtpValidateResponse.builder()
                .valid(false)
                .errorCode(errorCode)
                .remainingAttempts(remainingAttempts)
                .build();
    }

    private static String key(String activityFacilityId, String suffix) {
        return KEY_PREFIX + activityFacilityId + ":" + suffix;
    }
}

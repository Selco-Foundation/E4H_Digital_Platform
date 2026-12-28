package org.egov.activity.service;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.Facility;
import org.egov.activity.web.models.otp.*;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ActivityFacilityOtpServiceTest {

    private static final String AF_ID = "af-1";
    private static final String PHONE = "9876543210";

    private ActivityService activityService;
    private Producer producer;
    private RestTemplate restTemplate;
    private StringRedisTemplate redis;
    private ValueOperations<String, String> values;
    private ActivityConfiguration config;
    private ActivityFacilityOtpService service;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        activityService = mock(ActivityService.class);
        producer = mock(Producer.class);
        restTemplate = mock(RestTemplate.class);
        redis = mock(StringRedisTemplate.class);
        values = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(values);

        config = new ActivityConfiguration();
        config.setOtpServiceHost("http://otp");
        config.setOtpServiceCreateUrl("/otp/v1/_create");
        config.setOtpServiceValidateUrl("/otp/v1/_validate");
        config.setOtpExpirySeconds(300);
        config.setOtpResendAfterSeconds(30);
        config.setOtpMaxSends(5);
        config.setOtpSendWindowSeconds(3600);
        config.setOtpMaxAttempts(3);
        config.setSmsEnabled(true);
        config.setSmsNotificationTopic("sms-topic");
        config.setOtpSmsTemplate("Code {otp}, valid {minutes} min");

        service = new ActivityFacilityOtpService(activityService, config, producer, restTemplate, redis);
        when(activityService.searchActivityFacility(any(), anyInt(), anyInt(), anyString(), anyBoolean(), any()))
                .thenReturn(List.of(activityFacility(PHONE)));
    }

    @Test
    void sendsOtpToPocContactAndReturnsMaskedMobile() {
        when(values.setIfAbsent(eq("activity:otp:af-1:cooldown"), eq("1"), any(Duration.class))).thenReturn(true);
        when(values.increment("activity:otp:af-1:sends")).thenReturn(1L);
        when(restTemplate.postForObject(eq("http://otp/otp/v1/_create"), any(), eq(EgovOtpResponse.class)))
                .thenReturn(new EgovOtpResponse(null, EgovOtp.builder().otp("482913").build()));

        OtpGenerateResponse response = service.sendOtp(request(null));

        assertTrue(response.isSent());
        assertEquals("******3210", response.getMaskedMobile());
        assertEquals(30L, response.getResendAfterSeconds());
        verify(values).set("activity:otp:af-1:active", "1", Duration.ofSeconds(300));
        verify(producer).push("sms-topic", SmsRequest.builder().mobileNumber(PHONE).message("Code 482913, valid 5 min").build());
    }

    @Test
    void refusesSendWhileCooldownRuns() {
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(false);
        when(redis.getExpire("activity:otp:af-1:cooldown")).thenReturn(12L);

        OtpGenerateResponse response = service.sendOtp(request(null));

        assertFalse(response.isSent());
        assertEquals(ActivityFacilityOtpService.OTP_RESEND_TOO_SOON, response.getErrorCode());
        assertEquals(12L, response.getResendAfterSeconds());
        verifyNoInteractions(restTemplate, producer);
    }

    @Test
    void refusesSendOverWindowLimit() {
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true);
        when(values.increment("activity:otp:af-1:sends")).thenReturn(6L);
        when(redis.getExpire("activity:otp:af-1:sends")).thenReturn(1200L);

        OtpGenerateResponse response = service.sendOtp(request(null));

        assertFalse(response.isSent());
        assertEquals(ActivityFacilityOtpService.OTP_SEND_LIMIT_REACHED, response.getErrorCode());
        assertEquals(1200L, response.getResendAfterSeconds());
        verifyNoInteractions(restTemplate, producer);
    }

    @Test
    void failedGenerationReleasesTheRateLimit() {
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true);
        when(values.increment("activity:otp:af-1:sends")).thenReturn(1L);
        when(restTemplate.postForObject(anyString(), any(), eq(EgovOtpResponse.class))).thenReturn(null);

        assertThrows(CustomException.class, () -> service.sendOtp(request(null)));
        verify(redis).delete("activity:otp:af-1:cooldown");
        verify(values).decrement("activity:otp:af-1:sends");
        verifyNoInteractions(producer);
    }

    @Test
    void missingPocContactIsRejected() {
        when(activityService.searchActivityFacility(any(), anyInt(), anyInt(), anyString(), anyBoolean(), any()))
                .thenReturn(List.of(activityFacility(null)));

        CustomException e = assertThrows(CustomException.class, () -> service.sendOtp(request(null)));
        assertEquals("POC_CONTACT_NOT_FOUND", e.getCode());
    }

    @Test
    void unknownActivityFacilityIsRejected() {
        when(activityService.searchActivityFacility(any(), anyInt(), anyInt(), anyString(), anyBoolean(), any()))
                .thenReturn(List.of());

        CustomException e = assertThrows(CustomException.class, () -> service.sendOtp(request(null)));
        assertEquals("ACTIVITY_FACILITY_NOT_FOUND", e.getCode());
    }

    @Test
    void validOtpIsAcceptedOnce() {
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(true);
        when(values.increment("activity:otp:af-1:attempts")).thenReturn(1L);
        when(redis.getExpire("activity:otp:af-1:active")).thenReturn(200L);
        when(restTemplate.postForObject(eq("http://otp/otp/v1/_validate"), any(), eq(EgovOtpResponse.class)))
                .thenReturn(new EgovOtpResponse(null, EgovOtp.builder().validationSuccessful(true).build()));

        OtpValidateResponse response = service.validateOtp(request("482913"));

        assertTrue(response.isValid());
        assertNull(response.getErrorCode());
        verify(redis).delete(List.of("activity:otp:af-1:active", "activity:otp:af-1:attempts"));
    }

    @Test
    void wrongOtpReturnsRemainingAttempts() {
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(true);
        when(values.increment("activity:otp:af-1:attempts")).thenReturn(1L);
        when(restTemplate.postForObject(anyString(), any(), eq(EgovOtpResponse.class)))
                .thenThrow(new HttpClientErrorException(HttpStatus.BAD_REQUEST));

        OtpValidateResponse response = service.validateOtp(request("000000"));

        assertFalse(response.isValid());
        assertEquals(ActivityFacilityOtpService.OTP_INVALID, response.getErrorCode());
        assertEquals(2, response.getRemainingAttempts());
    }

    @Test
    void lastWrongTryLocksTheOtp() {
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(true);
        when(values.increment("activity:otp:af-1:attempts")).thenReturn(3L);
        when(restTemplate.postForObject(anyString(), any(), eq(EgovOtpResponse.class)))
                .thenThrow(new HttpClientErrorException(HttpStatus.BAD_REQUEST));

        OtpValidateResponse response = service.validateOtp(request("000000"));

        assertFalse(response.isValid());
        assertEquals(ActivityFacilityOtpService.OTP_TOO_MANY_ATTEMPTS, response.getErrorCode());
        assertEquals(0, response.getRemainingAttempts());
    }

    @Test
    void triesBeyondTheLimitDoNotReachEgovOtp() {
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(true);
        when(values.increment("activity:otp:af-1:attempts")).thenReturn(4L);

        OtpValidateResponse response = service.validateOtp(request("482913"));

        assertFalse(response.isValid());
        assertEquals(ActivityFacilityOtpService.OTP_TOO_MANY_ATTEMPTS, response.getErrorCode());
        verifyNoInteractions(restTemplate);
    }

    @Test
    void expiredOtpIsReported() {
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(false);

        OtpValidateResponse response = service.validateOtp(request("482913"));

        assertFalse(response.isValid());
        assertEquals(ActivityFacilityOtpService.OTP_EXPIRED, response.getErrorCode());
        verifyNoInteractions(restTemplate);
    }

    @Test
    void defaultOtpModeSkipsEgovOtpAndSms() {
        service = defaultOtpService("1234");
        when(values.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true);
        when(values.increment("activity:otp:af-1:sends")).thenReturn(1L);

        OtpGenerateResponse response = service.sendOtp(request(null));

        assertTrue(response.isSent());
        assertEquals("******3210", response.getMaskedMobile());
        verify(values).set("activity:otp:af-1:active", "1", Duration.ofSeconds(300));
        verifyNoInteractions(restTemplate, producer);
    }

    @Test
    void defaultOtpModeAcceptsOnlyTheDefaultCode() {
        service = defaultOtpService("1234");
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(true);
        when(values.increment("activity:otp:af-1:attempts")).thenReturn(1L, 2L);

        OtpValidateResponse wrong = service.validateOtp(request("9999"));
        assertFalse(wrong.isValid());
        assertEquals(ActivityFacilityOtpService.OTP_INVALID, wrong.getErrorCode());
        assertTrue(service.validateOtp(request("1234")).isValid());
        verifyNoInteractions(restTemplate);
    }

    @Test
    void defaultOtpModeStillExpires() {
        service = defaultOtpService("1234");
        when(redis.hasKey("activity:otp:af-1:active")).thenReturn(false);

        OtpValidateResponse response = service.validateOtp(request("1234"));

        assertFalse(response.isValid());
        assertEquals(ActivityFacilityOtpService.OTP_EXPIRED, response.getErrorCode());
    }

    @Test
    void defaultOtpMustBeFourDigits() {
        assertThrows(IllegalStateException.class, () -> defaultOtpService("12345"));
        assertThrows(IllegalStateException.class, () -> defaultOtpService("12a4"));
    }

    @Test
    void masksAllButLastFourDigits() {
        assertEquals("******3210", ActivityFacilityOtpService.maskMobile("9876543210"));
        assertEquals("123", ActivityFacilityOtpService.maskMobile("123"));
    }

    private ActivityFacilityOtpService defaultOtpService(String defaultOtp) {
        config.setDefaultOtpEnabled(true);
        config.setDefaultOtp(defaultOtp);
        return new ActivityFacilityOtpService(activityService, config, producer, restTemplate, redis);
    }

    private static ActivityFacilityOtpRequest request(String otp) {
        User user = User.builder().uuid("u-1").tenantId("in").build();
        return ActivityFacilityOtpRequest.builder()
                .requestInfo(RequestInfo.builder().userInfo(user).build())
                .activityFacilityId(AF_ID)
                .otp(otp)
                .build();
    }

    private static ActivityFacility activityFacility(String pocContact) {
        Map<String, Object> details = new HashMap<>();
        if (pocContact != null) {
            details.put("pocContact", pocContact);
        }
        Facility facility = new Facility();
        facility.setFacilityId("FAC/2026/1");
        facility.setFacilityDetails(details);
        ActivityFacility activityFacility = new ActivityFacility();
        activityFacility.setId(AF_ID);
        activityFacility.setTenantId("in");
        activityFacility.setFacility(facility);
        return activityFacility;
    }
}

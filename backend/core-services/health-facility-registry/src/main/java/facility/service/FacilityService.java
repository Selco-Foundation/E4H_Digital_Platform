package facility.service;

import facility.config.Configuration;
import facility.repository.FacilityRepository;
import facility.util.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import facility.web.models.*;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.models.AuditDetails;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.dao.IncorrectResultSizeDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.*;
import java.util.stream.Collectors;

import static facility.config.ServiceConstants.FACILITY_ADMIN;
import static facility.config.ServiceConstants.SYSTEM_USER;

@Service
@Slf4j
public class FacilityService {
    /** Serialises additional_details for the mapped-vendor backfill's JSONB write. */
    private static final ObjectMapper ADDITIONAL_DETAILS_MAPPER = new ObjectMapper();

    private static final String CATEGORY_HEALTH = "HEALTH";
    public static final String CATEGORY_ANGANWADI = "ANGANWADI";
    /** When category is HEALTH, MDMS-style rule: at least one of HFR ID or NIN ID must be present. */
    private static final String ERR_HFR_OR_NIN_REQUIRED_WHEN_HEALTH =
            "When Facility Category is HEALTH, at least one of HFR ID or NIN ID is required.";
    private static final String ERR_POC_USERNAME_REQUIRED_WHEN_ANGANWADI =
            "PoC Username is required when Facility Category is ANGANWADI.";

    private final FacilityRepository facilityRepository;
    private final JdbcTemplate jdbcTemplate;
    private final FacilityRowMapper facilityRowMapper;
    private final IdgenUtil idgenUtil;
    private final FacilityMdmsValidator facilityMdmsValidator;
    private final BoundaryValidator boundaryValidator;
    private final FacilityQueryDao facilityQueryDao;
    private final BoundaryService boundaryService;
    private final Configuration configs;
    private final FacilityKibanaMapper facilityKibanaMapper;
    private final FacilityProjectClient facilityProjectClient;
    private final PocPhoneCipher pocPhoneCipher;
    private BoundaryUtil boundaryUtil;

    private FacilityRowMapperV2 facilityRowMapperV2;

    private final HRMSUtils hrmsUtils;
    private final HRMSService hrmsService;
    private final VendorOrganisationService vendorOrganisationService;
    private final RestTemplate restTemplate;
    private final FacilityAnalyticsService facilityAnalyticsService;

    private static final String LOCALIZATION_MODULE = "rainmaker-in";
    private static final String LOCALIZATION_LOCALE = "en_IN";
    // Existing boundary localization upsert uses tenantId="in" (see ingestion-service / im-service migrations)
    private static final String LOCALIZATION_TENANT_ID = "in";
    /** Tenant used for boundary entity and boundary_relationship (all facilities). */
    private static final String BOUNDARY_TENANT_ID = "in";

    public FacilityService(
            FacilityRepository facilityRepository,
            JdbcTemplate jdbcTemplate,
            FacilityRowMapper facilityRowMapper,
            IdgenUtil idgenUtil,
            FacilityMdmsValidator facilityMdmsValidator,
            BoundaryValidator boundaryValidator,
            FacilityQueryDao facilityQueryDao,
            BoundaryService boundaryService,
            Configuration configs,
            FacilityKibanaMapper facilityKibanaMapper,
            FacilityProjectClient facilityProjectClient,
            PocPhoneCipher pocPhoneCipher,
            BoundaryUtil boundaryUtil,
            FacilityRowMapperV2 facilityRowMapperV2,
            HRMSUtils hrmsUtils,
            HRMSService hrmsService,
            VendorOrganisationService vendorOrganisationService,
            RestTemplate restTemplate,
            FacilityAnalyticsService facilityAnalyticsService) {
        this.facilityRepository = facilityRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.facilityRowMapper = facilityRowMapper;
        this.idgenUtil = idgenUtil;
        this.facilityMdmsValidator = facilityMdmsValidator;
        this.boundaryValidator = boundaryValidator;
        this.facilityQueryDao = facilityQueryDao;
        this.boundaryService = boundaryService;
        this.configs = configs;
        this.facilityKibanaMapper = facilityKibanaMapper;
        this.facilityProjectClient = facilityProjectClient;
        this.pocPhoneCipher = pocPhoneCipher;
        this.boundaryUtil = boundaryUtil;
        this.facilityRowMapperV2 = facilityRowMapperV2;
        this.hrmsUtils = hrmsUtils;
        this.hrmsService = hrmsService;
        this.vendorOrganisationService = vendorOrganisationService;
        this.restTemplate = restTemplate;
        this.facilityAnalyticsService = facilityAnalyticsService;
    }

    /**
     * Creates facilities in the system after validation.
     * Validates against MDMS, ensures boundary codes are valid,
     * generates facility IDs and address IDs if missing, and checks for uniqueness.
     *
     * <p><b>Boundary Creation Behavior:</b></p>
     * <ul>
     *   <li>Facility boundaries are created via external boundary service API calls</li>
     *   <li>Boundary codes are validated before creation to ensure parent boundaries exist</li>
     * </ul>
     *
     * @param request FacilityCreateRequest containing a list of facilities
     * @return list of successfully validated and pushed facilities
     * @throws CustomException if validation fails (MDMS, uniqueness, boundary validation)
     */
    @Transactional(rollbackFor = Exception.class)
    public List<Facility> createFacility(FacilityCreateRequest request) {
        log.trace("Entering createFacility method");
        List<FacilityCreate> facilities = request.getFacilities();
        log.info("Processing facility create request for {} facilities", facilities.size());

        // Normalize facility names (trim + collapse multiple spaces) before any validation
        if (facilities != null) {
            for (FacilityCreate fc : facilities) {
                if (fc != null && fc.getFacilityName() != null) {
                    fc.setFacilityName(
                            fc.getFacilityName()
                                    .trim()
                                    .replaceAll("\\s+", " ")
                    );
                }
            }
        }

        // Group facility create requests by tenant ID for batch validation and processing
        Map<String, List<FacilityCreate>> facilitiesByTenant = facilities.stream()
                .collect(Collectors.groupingBy(FacilityCreate::getTenantId));
        log.debug("Grouped facilities into {} tenant groups", facilitiesByTenant.size());

        List<Facility> validatedFacilities = new ArrayList<>();

        for (Map.Entry<String, List<FacilityCreate>> entry : facilitiesByTenant.entrySet()) {
            String tenantId = entry.getKey();
            List<FacilityCreate> facilityCreateList = entry.getValue();
            log.info("Processing {} facilities for tenant {}", facilityCreateList.size(), tenantId);
            List<Facility> tenantFacilities = new ArrayList<>();

            // Validate block boundary codes in bulk
            Set<String> blockBoundaryCodes = facilityCreateList.stream()
                    .map(FacilityCreate::getBlockBoundaryCode)
                    .collect(Collectors.toSet());
            log.debug("Validating {} unique block boundary codes for tenant {}", blockBoundaryCodes.size(), tenantId);
            boundaryValidator.validateBoundaries(blockBoundaryCodes, tenantId, request.getRequestInfo());

            List<Boundary> boundaryList = new ArrayList<>();
            List<BoundaryRelation> boundaryRelationList = new ArrayList<>();
            // Not persisted: the vendor is validated with everything else and then mapped in HRMS.
            Map<String, String> vendorCodeByFacilityId = new HashMap<>();

            for (FacilityCreate facilityCreate : facilityCreateList) {
                Facility facility = Facility.builder()
                        .tenantId(tenantId)
                        .facilityCategory(facilityCreate.getFacilityCategory())
                        .facilityType(facilityCreate.getFacilityType())
                        .facilitySubtype(facilityCreate.getFacilitySubtype())
                        .facilityName(facilityCreate.getFacilityName()!=null ? facilityCreate.getFacilityName().trim() : facilityCreate.getFacilityName())
                        .facilityOwnership(facilityCreate.getFacilityOwnership())
                        .facilityPocName(facilityCreate.getFacilityPocName())
                        .facilityPocEmail(facilityCreate.getFacilityPocEmail())
                        .facilityPocPhone(facilityCreate.getFacilityPocPhone())
                        .facilityPocUsername(facilityCreate.getFacilityPocUsername())
                        .hfrId(facilityCreate.getHfrId())
                        .ninId(facilityCreate.getNinId())
                        .userId(facilityCreate.getUserId())
                        .facilityStatus(facilityCreate.getFacilityStatus())
                        .facilityRegion(facilityCreate.getFacilityRegion())
                        .address(facilityCreate.getAddress())
                        .facilityDetails(facilityCreate.getFacilityDetails())
                        .wfStatus(facilityCreate.getWfStatus())
                        .additionalDetails(facilityCreate.getAdditionalDetails())
                        .isActive(true)
                        .isOnmReady(facilityCreate.getIsOnmReady())
                        .solarInstallationDate(facilityCreate.getSolarInstallationDate())
                        .rmsInstallationDate(facilityCreate.getRmsInstallationDate())
                        .solarSystemCapacityKwp(facilityCreate.getSolarSystemCapacityKwp())
                        .build();

                facility.setFacilityId(idgenUtil.getIdList(
                        request.getRequestInfo(), tenantId, "facility.id", "", 1
                ).get(0));
                String vendorCode = vendorCodeOf(facilityCreate);
                if (vendorCode != null) {
                    vendorCodeByFacilityId.put(facility.getFacilityId(), vendorCode);
                }

                String facilityBoundaryCode = facilityCreate.getBlockBoundaryCode() + "_" + facility.getFacilityId();

                boundaryList.add(
                        Boundary.builder()
                                .tenantId(tenantId)
                                .code(facilityBoundaryCode)
                                .build()
                );
                boundaryRelationList.add(
                        BoundaryRelation.builder()
                                .tenantId(tenantId)
                                .boundaryType("Facility")
                                .code(facilityBoundaryCode)
                                .parent(facilityCreate.getBlockBoundaryCode())
                                .hierarchyType("SELCO")
                                .build()
                );
                facility.setBoundaryCode(facilityBoundaryCode);

                // Set default workflow status and activation flag
                if (facility.getWfStatus() == null) facility.setWfStatus("CREATED");
                if (facility.getIsActive() == null) facility.setIsActive(true);

                // Generate address ID if missing
                if (facility.getAddress().getAddressId() == null) {
                    facility.getAddress().setAddressId(UUID.randomUUID().toString());
                }

                // HFR/NIN are category-aware: mandatory only for HEALTH.
                validateCategoryBasedIdentifiers(facility.getFacilityCategory(), facility.getHfrId(), facility.getNinId());

                // Check uniqueness of facility name + boundaryCode
                validateFacilityNameBoundaryCodeUnique(facility, tenantId);

                validateAnganwadiPocUsernamePresent(facility.getFacilityCategory(), facility.getFacilityPocUsername(), tenantId);

                tenantFacilities.add(facility);
            }

            // HFR ID, NIN ID and POC username must be unique across all three fields, within this
            // request, among existing facilities and among HRMS usernames. Checked for the whole
            // batch at once so every conflict is reported, not just the first.
            validateIdentifiersUnique(
                    tenantFacilities.stream().map(FacilityService::identifiersOf).toList(),
                    tenantId, null, Set.of(), request.getRequestInfo()
            );

            // Validate facilities against MDMS master data
            log.info("Validating {} facilities against MDMS for tenant {}", tenantFacilities.size(), tenantId);
            facilityMdmsValidator.validateAgainstMDMS(tenantFacilities, tenantId, request.getRequestInfo());

            // Every vendor must exist and have an active Complaint Resolver, checked here because
            // the mapping itself runs after the boundaries are written and can't refuse a facility.
            // Skipped, like the mapping, when the caller maps vendors itself.
            boolean mapVendors = !Boolean.TRUE.equals(request.getSkipVendorJurisdictionAssignment());
            Map<String, VendorOrganisationService.ResolvedVendor> resolvedVendors = mapVendors
                    ? vendorOrganisationService.resolveVendors(vendorCodeByFacilityId.values(), tenantId, request.getRequestInfo())
                    : Map.of();

            //todo: handle boundary or boundary relation creation failure??
            log.info("Creating {} boundaries for tenant {}", boundaryList.size(), tenantId);
            BoundaryCreateRequest boundaryCreateRequest = BoundaryCreateRequest.builder()
                    .requestInfo(request.getRequestInfo())
                    .boundary(boundaryList)
                    .build();
            boundaryService.createBoundaries(boundaryCreateRequest);

            log.info("Creating {} boundary relationships for tenant {}", boundaryRelationList.size(), tenantId);
            for (BoundaryRelation boundaryRelation: boundaryRelationList) {
                BoundaryRelationshipRequest boundaryRelationshipRequest = BoundaryRelationshipRequest.builder()
                        .requestInfo(request.getRequestInfo())
                        .boundaryRelationship(boundaryRelation)
                        .build();
                boundaryService.createBoundaryRelationship(boundaryRelationshipRequest);
            }

            // Create localization messages for each facility boundary (code: Boundary_{facilityBoundaryCode})
            upsertFacilityBoundaryLocalizations(tenantFacilities, request.getRequestInfo());

            // Map each facility to its vendor's resolver and stamp the mapped-vendor label, after the
            // boundaries exist and before anything is pushed, so the label is persisted with the row
            // and the Kibana mapper's HRMS lookup further down finds the mapping. Skipped when the
            // caller owns the vendor mapping: a label stamped here would name a vendor this service
            // never mapped.
            if (mapVendors) {
                vendorOrganisationService.mapCreatedFacilities(tenantFacilities, vendorCodeByFacilityId,
                        resolvedVendors, tenantId, request.getRequestInfo());
            }

            log.info("Pushing {} facilities to Kafka for tenant {}", tenantFacilities.size(), tenantId);
            for (Facility facility : tenantFacilities) {
                // Keep original (unencrypted) POC mobile number for HRMS user creation — the push
                // below encrypts facility.facilityPocPhone in place.
                String originalPocMobileNumber = facility.getFacilityPocPhone();

                Long time = System.currentTimeMillis();
                facility.setAuditDetails(AuditDetails.builder().createdBy(request.getRequestInfo().getUserInfo().getUuid()).lastModifiedBy(request.getRequestInfo().getUserInfo().getUuid()).createdTime(time).lastModifiedTime(time).build());

                log.trace("Processing facility: {}", facility.getFacilityId());

                // The mapped vendor has no column of its own - it is persisted inside
                // additional_details - so it has to be folded in before the push below, which
                // serializes the facility as it stands. Anything set afterwards still reaches the
                // Kibana document built further down, but never the row.
                FacilityMappedVendorHelper.hydrateFromAdditionalDetails(facility);
                if (FacilityMappedVendorHelper.hasMappedVendor(facility)) {
                    // Only when there is one to write: syncing unconditionally would stamp a null
                    // mappedVendorName/mappedVendorUserName pair onto every facility created without
                    // a vendor, and an update payload echoing those keys back reads as a deliberate
                    // clear rather than as "not supplied" (see mergeMappedVendorFromUpdate).
                    FacilityMappedVendorHelper.syncToAdditionalDetails(facility);
                }

                // Push to Kafka topic for persistence
                facilityRepository.pushCreateFacility(facility);

                // Every facility gets its PoC user, active only when ONM ready. Swallow failures so a
                // transient HRMS/user-service outage doesn't fail the whole create request after
                // the facility itself has already been persisted.
                boolean onmReady = Boolean.TRUE.equals(facility.getIsOnmReady());
                try {
                    syncPocUser(facility, tenantId, request.getRequestInfo(), originalPocMobileNumber, onmReady);
                } catch (Exception e) {
                    log.error("Error syncing POC user for facility {}: {}",
                            sanitizeForLog(facility.getFacilityId()), e.getMessage(), e);
                }

                if (onmReady) {
                    // Push to Kibana for indexing
                    FacilityKibanaIndex kibanaIndex = facilityKibanaMapper.toKibanaIndex(facility, request.getRequestInfo());
                    facilityRepository.pushToKibana(kibanaIndex);
                }

                validatedFacilities.add(facility);
            }

        }

        log.info("Successfully created {} facilities", validatedFacilities.size());
        // One FACILITY_CREATE analytics event per created facility (best-effort, never throws).
        facilityAnalyticsService.publishCreateEvents(request.getRequestInfo(), validatedFacilities);
        log.trace("Exiting createFacility method");
        return validatedFacilities;
    }

    private void upsertFacilityBoundaryLocalizations(List<Facility> facilities, RequestInfo requestInfo) {
        if (facilities == null || facilities.isEmpty()) {
            return;
        }

        // Build localization messages
        List<Map<String, String>> messages = new ArrayList<>();
        for (Facility facility : facilities) {
            if (facility == null) continue;
            String facilityBoundaryCode = facility.getBoundaryCode();
            if (facilityBoundaryCode == null || facilityBoundaryCode.isBlank()) continue;

            String localizationCode = "Boundary_" + facilityBoundaryCode;

            // Display name for this boundary localization: use facility name when available.
            String displayName = facility.getFacilityName();
            if (displayName == null || displayName.isBlank()) {
                displayName = localizationCode;
            }

            messages.add(Map.of(
                    "code", localizationCode,
                    "message", displayName,
                    "module", LOCALIZATION_MODULE,
                    "locale", LOCALIZATION_LOCALE
            ));
        }

        if (messages.isEmpty()) {
            return;
        }

        String localizationHost = configs.getLocalizationHost();
        String localizationContextPath = configs.getLocalizationContextPath();
        if (localizationHost == null || localizationHost.isBlank()
                || localizationContextPath == null || localizationContextPath.isBlank()) {
            log.warn("Localization host/context not configured; skipping facility boundary localization upsert");
            return;
        }

        String upsertUrl = UriComponentsBuilder.fromUriString(localizationHost)
                .path(localizationContextPath)
                .path(configs.getLocalizationUpsertPath())
                .toUriString();

        log.info("Upserting facility boundary localizations: messages={}, module={}, locale={}",
                messages.size(), LOCALIZATION_MODULE, LOCALIZATION_LOCALE);

        Map<String, Object> payload = new HashMap<>();
        payload.put("RequestInfo", requestInfo);
        payload.put("tenantId", LOCALIZATION_TENANT_ID);
        payload.put("messages", messages);

        try {
            restTemplate.postForObject(upsertUrl, payload, Map.class);
            log.info("Completed facility boundary localization upsert successfully: messages={}", messages.size());
        } catch (Exception e) {
            // Best-effort: we don't want to fail the entire facility create due to localization.
            log.error("Localization upsert failed for facility boundary localizations: messages={}", messages.size(), e);
        }
    }

    /**
     * Checks whether a facility with the same name and boundary already exists
     * in the given tenant. Throws a CustomException if duplicate found.
     */
    private void validateFacilityNameBoundaryCodeUnique(Facility facility, String tenantId) {
        log.trace("Entering validateFacilityNameBoundaryCodeUnique method");
        if (facility.getFacilityName() != null && facility.getBoundaryCode() != null) {
            log.debug("Checking uniqueness of facility name and boundary code for tenant {}", tenantId);
            boolean exists = facilityQueryDao.existsByFacilityNameAndBoundary(
                    tenantId, facility.getFacilityName(), facility.getBoundaryCode()
            );

            if (exists) {
                log.warn("Duplicate facility found: name={}, boundaryCode={}, tenantId={}",
                        sanitizeForLog(facility.getFacilityName()), facility.getBoundaryCode(), tenantId);
                throw new CustomException("FACILITY_DUPLICATE_NAME_LOCATION",
                        "A facility with the same name and boundary already exists in this tenant");
            }
            log.debug("Facility name and boundary code are unique");
        }
        log.trace("Exiting validateFacilityNameBoundaryCodeUnique method");
    }

    /** The values of a facility that can become its POC's HRMS username, keyed by field label. */
    private record FacilityIdentifiers(String facilityLabel, Map<String, String> valuesByField) {
    }

    private static final String FIELD_HFR_ID = "HFR ID";
    private static final String FIELD_NIN_ID = "NIN ID";
    private static final String FIELD_POC_USERNAME = "PoC Username";

    private static FacilityIdentifiers identifiersOf(Facility facility) {
        HealthFacilityDetails details = facility.getFacilityDetails();
        return identifiersOf(
                facility.getFacilityName(),
                firstNonBlank(facility.getHfrId(), details != null ? details.getHfrId() : null),
                firstNonBlank(facility.getNinId(), details != null ? details.getNinId() : null),
                facility.getFacilityPocUsername()
        );
    }

    private static FacilityIdentifiers identifiersOf(String facilityName, String hfrId, String ninId, String pocUsername) {
        Map<String, String> values = new LinkedHashMap<>();
        putTrimmed(values, FIELD_HFR_ID, hfrId);
        putTrimmed(values, FIELD_NIN_ID, ninId);
        putTrimmed(values, FIELD_POC_USERNAME, pocUsername);
        String label = facilityName == null || facilityName.isBlank() ? "(unnamed)" : facilityName.trim();
        return new FacilityIdentifiers(label, values);
    }

    private static void putTrimmed(Map<String, String> values, String field, String value) {
        if (value != null && !value.isBlank()) {
            values.put(field, value.trim());
        }
    }

    /**
     * Validates that HFR ID, NIN ID and POC username are unique across all three fields: any of
     * them can become the POC's HRMS username (POC username for ANGANWADI, otherwise HFR ID then
     * NIN ID), and HRMS does not allow two employees with the same username. A value is rejected
     * when it is used by another facility in the same request, by an existing facility in the
     * tenant (in any of the three columns), or as the code of an existing HRMS employee.
     * A facility may repeat a value in its own fields, since that still yields a single user.
     *
     * @param facilities        identifiers of the facilities being created or updated
     * @param excludeFacilityId facility being updated (its own row is not a conflict), or null on create
     * @param unchangedValues   values the facility already had (update only); they are not
     *                          re-checked, so an edit is not blocked by a conflict it did not introduce
     * @throws CustomException FACILITY_DUPLICATE_IDENTIFIER listing every conflict found
     */
    private void validateIdentifiersUnique(
            List<FacilityIdentifiers> facilities, String tenantId, String excludeFacilityId,
            Set<String> unchangedValues, RequestInfo requestInfo
    ) {
        List<String> errors = findIdentifierConflicts(facilities, tenantId, excludeFacilityId, unchangedValues, requestInfo)
                .stream().flatMap(List::stream).toList();
        if (!errors.isEmpty()) {
            errors.forEach(error -> log.warn("Duplicate facility identifier in tenant {}: {}", tenantId, error));
            throw new CustomException("FACILITY_DUPLICATE_IDENTIFIER", String.join("; ", errors));
        }
    }

    /**
     * Checks HFR ID, NIN ID and POC username of facilities that are about to be created, without
     * creating anything, using the same rules as {@link #createFacility}. Lets bulk ingestion
     * report each conflicting row before it sends the batch.
     */
    public FacilityIdentifierValidationResponse validateIdentifiers(FacilityIdentifierValidationRequest request) {
        List<FacilityIdentifierCheck> checks = request.getFacilities() == null ? List.of() : request.getFacilities();
        List<FacilityIdentifiers> facilities = checks.stream()
                .map(c -> identifiersOf(c.getFacilityName(), c.getHfrId(), c.getNinId(), c.getFacilityPocUsername()))
                .toList();
        List<List<String>> errorsByFacility = findIdentifierConflicts(
                facilities, request.getTenantId(), null, Set.of(), request.getRequestInfo());

        List<FacilityIdentifierConflict> conflicts = new ArrayList<>();
        for (int i = 0; i < errorsByFacility.size(); i++) {
            if (!errorsByFacility.get(i).isEmpty()) {
                conflicts.add(FacilityIdentifierConflict.builder().index(i).errors(errorsByFacility.get(i)).build());
            }
        }
        log.info("Identifier validation for {} facilities in tenant {} found {} with conflicts",
                facilities.size(), request.getTenantId(), conflicts.size());
        return FacilityIdentifierValidationResponse.builder().conflicts(conflicts).build();
    }

    /** Runs the checks described on {@link #validateIdentifiersUnique}; returns the errors of each facility, by position. */
    private List<List<String>> findIdentifierConflicts(
            List<FacilityIdentifiers> facilities, String tenantId, String excludeFacilityId,
            Set<String> unchangedValues, RequestInfo requestInfo
    ) {
        log.trace("Entering findIdentifierConflicts method");
        List<List<String>> errors = new ArrayList<>();
        for (int i = 0; i < facilities.size(); i++) {
            errors.add(new ArrayList<>());
        }

        // 1. Within the request: the same value on two different facilities.
        Map<String, FacilityIdentifiers> firstOwner = new HashMap<>();
        Map<String, String> firstOwnerField = new HashMap<>();
        for (int i = 0; i < facilities.size(); i++) {
            FacilityIdentifiers facility = facilities.get(i);
            Set<String> seenOnThisFacility = new HashSet<>();
            for (Map.Entry<String, String> entry : facility.valuesByField().entrySet()) {
                String value = entry.getValue();
                if (!seenOnThisFacility.add(value)) {
                    continue;
                }
                FacilityIdentifiers owner = firstOwner.putIfAbsent(value, facility);
                if (owner == null) {
                    firstOwnerField.put(value, entry.getKey());
                } else {
                    errors.get(i).add(String.format("%s '%s' of facility '%s' is also the %s of facility '%s' in this upload",
                            entry.getKey(), value, facility.facilityLabel(), firstOwnerField.get(value), owner.facilityLabel()));
                }
            }
        }

        Set<String> toCheck = new LinkedHashSet<>(firstOwner.keySet());
        toCheck.removeAll(unchangedValues);

        // 2. Existing facilities in the tenant, matching any of the three columns.
        Map<String, List<String>> usedByExisting = new HashMap<>();
        for (FacilityQueryDao.IdentifierOwner owner
                : facilityQueryDao.findFacilitiesByIdentifiers(tenantId, toCheck, excludeFacilityId)) {
            String ownerLabel = owner.facilityId() + (owner.facilityName() != null ? " (" + owner.facilityName() + ")" : "");
            addUse(usedByExisting, toCheck, owner.hfrId(), FIELD_HFR_ID + " of facility " + ownerLabel);
            addUse(usedByExisting, toCheck, owner.ninId(), FIELD_NIN_ID + " of facility " + ownerLabel);
            addUse(usedByExisting, toCheck, owner.facilityPocUsername(), FIELD_POC_USERNAME + " of facility " + ownerLabel);
        }

        // 3. Existing HRMS usernames, for values no facility explains.
        Set<String> hrmsCandidates = new LinkedHashSet<>(toCheck);
        hrmsCandidates.removeAll(usedByExisting.keySet());
        Set<String> usedInHrms = hrmsService.findExistingEmployeeCodes(hrmsCandidates, tenantId, requestInfo);

        for (int i = 0; i < facilities.size(); i++) {
            FacilityIdentifiers facility = facilities.get(i);
            Set<String> reportedForThisFacility = new HashSet<>();
            for (Map.Entry<String, String> entry : facility.valuesByField().entrySet()) {
                String value = entry.getValue();
                if (!reportedForThisFacility.add(value) || firstOwner.get(value) != facility) {
                    continue; // repeated on this facility, or already reported as an in-request duplicate
                }
                List<String> uses = usedByExisting.get(value);
                if (uses != null) {
                    errors.get(i).add(String.format("%s '%s' of facility '%s' is already used as the %s",
                            entry.getKey(), value, facility.facilityLabel(), String.join(", ", uses)));
                } else if (usedInHrms.contains(value)) {
                    errors.get(i).add(String.format("%s '%s' of facility '%s' is already the username of an HRMS employee",
                            entry.getKey(), value, facility.facilityLabel()));
                }
            }
        }

        log.trace("Exiting findIdentifierConflicts method");
        return errors;
    }

    private static void addUse(Map<String, List<String>> usedBy, Set<String> wanted, String value, String use) {
        if (value != null && wanted.contains(value)) {
            usedBy.computeIfAbsent(value, v -> new ArrayList<>()).add(use);
        }
    }

    /** POC username is required for ANGANWADI facilities, since it becomes the POC's HRMS username. */
    private void validateAnganwadiPocUsernamePresent(String facilityCategory, String facilityPocUsername, String tenantId) {
        String normalizedCategory = facilityCategory == null ? "" : facilityCategory.trim().toUpperCase(Locale.ROOT);
        if (CATEGORY_ANGANWADI.equals(normalizedCategory)
                && (facilityPocUsername == null || facilityPocUsername.isBlank())) {
            log.warn("Missing facility POC username for ANGANWADI facility in tenant {}", tenantId);
            throw new IllegalArgumentException(ERR_POC_USERNAME_REQUIRED_WHEN_ANGANWADI);
        }
    }

    /**
     * The facility's vendor code, trimmed; null when it has none. Falls back to the legacy
     * {@code facility_details.vendor_code} for callers not yet sending it on the facility.
     */
    @SuppressWarnings("deprecation")
    static String vendorCodeOf(FacilityCreate facilityCreate) {
        String code = facilityCreate.getVendorCode();
        if ((code == null || code.isBlank()) && facilityCreate.getFacilityDetails() != null) {
            code = facilityCreate.getFacilityDetails().getVendorCode();
        }
        return code == null || code.isBlank() ? null : code.trim();
    }

    private void validateCategoryBasedIdentifiers(String facilityCategory, String hfrId, String ninId) {
        String normalizedCategory = facilityCategory == null ? "" : facilityCategory.trim().toUpperCase(Locale.ROOT);
        if (CATEGORY_HEALTH.equals(normalizedCategory)) {
            boolean hasHfr = hfrId != null && !hfrId.isBlank();
            boolean hasNin = ninId != null && !ninId.isBlank();
            if (!hasHfr && !hasNin) {
                throw new IllegalArgumentException(ERR_HFR_OR_NIN_REQUIRED_WHEN_HEALTH);
            }
            return;
        }
        if (CATEGORY_ANGANWADI.equals(normalizedCategory)) {
            // Explicitly optional for ANGANWADI.
            return;
        }
    }

    private static String firstNonBlank(String primary, String fallback) {
        if (primary != null && !primary.isBlank()) {
            return primary;
        }
        return fallback;
    }

    /**
     * Brings the facility's PoC (HCR) user in HRMS in line with the facility.
     *
     * <ul>
     *   <li>The user exists whenever the facility does: it is created if missing, inactive unless
     *       {@code active}.</li>
     *   <li>Its username always follows the facility identifier ({@code facilityPocUsername} for
     *       {@code ANGANWADI}, otherwise HFR ID, then NIN ID), whatever the ONM state.</li>
     *   <li>When {@code active}, an inactive user is activated, and only then is its password set.
     *       Deactivation is the caller's job ({@link #deactivateFacilityPOCUser}).</li>
     * </ul>
     *
     * <p>The user is found by the facility's boundary code, so a stale identifier on either side
     * doesn't produce a duplicate. Missing PoC name, contact or identifier means no user, as before.
     *
     * @param facility the facility, with every field it currently has
     * @param active   whether the PoC should be able to sign in (the facility is ONM ready)
     */
    void syncPocUser(Facility facility, String tenantId, RequestInfo requestInfo,
                     String plainPocMobileNumber, boolean active) {
        HealthFacilityDetails facilityDetails = facility.getFacilityDetails();
        
        // If facilityDetails is null or missing values, populate from direct fields
        if (facilityDetails == null) {
            facilityDetails = HealthFacilityDetails.builder().build();
            facility.setFacilityDetails(facilityDetails);
        }
        
        // The facility's own columns are the truth. facility_details may still carry copies an older
        // rename wrote into it, so a column that is set always wins; a blank column means cleared.
        facilityDetails.setHfrId(preferColumn(facility.getHfrId(), facilityDetails.getHfrId()));
        facilityDetails.setNinId(preferColumn(facility.getNinId(), facilityDetails.getNinId()));
        facilityDetails.setPocContact(preferColumn(plainPocMobileNumber, facilityDetails.getPocContact()));
        facilityDetails.setPocName(preferColumn(facility.getFacilityPocName(), facilityDetails.getPocName()));
        facilityDetails.setPocEmail(preferColumn(facility.getFacilityPocEmail(), facilityDetails.getPocEmail()));

        String normalizedCategory = facility.getFacilityCategory() == null
                ? ""
                : facility.getFacilityCategory().trim().toUpperCase(Locale.ROOT);
        boolean isAnganwadi = CATEGORY_ANGANWADI.equals(normalizedCategory);

        // Validate required fields (ANGANWADI: POC username + contact + name; HEALTH/other: HFR or NIN + contact + name)
        if (isAnganwadi) {
            String pocUsername = facility.getFacilityPocUsername() == null
                    ? ""
                    : facility.getFacilityPocUsername().trim();
            if (pocUsername.isBlank()
                    || facilityDetails.getPocContact() == null || facilityDetails.getPocContact().isBlank()
                    || facilityDetails.getPocName() == null || facilityDetails.getPocName().isBlank()) {
                log.warn("Cannot create POC user for ANGANWADI facility {}: missing facility POC username, POC contact, or POC name. " +
                                "POC username: {}, POC Contact: {}, POC Name: {}",
                        sanitizeForLog(facility.getFacilityId()),
                        sanitizeForLog(pocUsername.isBlank() ? null : pocUsername),
                        sanitizeForLog(facilityDetails.getPocContact()),
                        sanitizeForLog(facilityDetails.getPocName() != null ? facilityDetails.getPocName() : "null"));
                return;
            }
        } else {
            String facilityIdentifier = resolveFacilityIdentifier(facility, facilityDetails);
            if (facilityIdentifier == null || facilityIdentifier.isBlank()
                    || facilityDetails.getPocContact() == null || facilityDetails.getPocContact().isBlank()
                    || facilityDetails.getPocName() == null || facilityDetails.getPocName().isBlank()) {
                log.warn("Cannot create POC user for facility {}: missing facility identifier (HFR or NIN ID), POC contact, or POC name. " +
                        "HFR ID: {}, NIN ID: {}, POC Contact: {}, POC Name: {}",
                        sanitizeForLog(facility.getFacilityId()),
                        sanitizeForLog(facilityDetails.getHfrId()),
                        sanitizeForLog(facilityDetails.getNinId()),
                        sanitizeForLog(facilityDetails.getPocContact()),
                        sanitizeForLog(facilityDetails.getPocName() != null ? facilityDetails.getPocName() : "null"));
                return;
            }
        }

        // Find the (at most one, first match taken) employee - active or inactive - assigned to
        // this facility's boundary. Search is boundary-based (not by identifier) so it's resilient
        // to the facility's stored HFR/NIN/POC username having drifted out of date, and so an
        // existing-but-inactive POC employee is found (and reactivated) rather than duplicated.
        String boundaryCode = facility.getBoundaryCode();
        if (boundaryCode == null || boundaryCode.isBlank()) {
            log.warn("Cannot sync POC user for facility {}: missing boundary code", sanitizeForLog(facility.getFacilityId()));
            return;
        }
        Employee matchedEmployee = hrmsUtils.getEmployeeByBoundaryCode(requestInfo, boundaryCode);

        String username;
        boolean usernameMatches;
        boolean updatingHfr = false;
        if (isAnganwadi) {
            username = facility.getFacilityPocUsername().trim();
            usernameMatches = matchedEmployee != null && username.equals(codeOf(matchedEmployee));
        } else {
            String hfr = facilityDetails.getHfrId();
            String nin = facilityDetails.getNinId();
            boolean hasHfr = hfr != null && !hfr.isBlank();
            boolean hasNin = nin != null && !nin.isBlank();
            username = hasHfr ? hfr.trim() : (hasNin ? nin.trim() : null);
            if (username == null) {
                log.warn("Cannot sync POC user for facility {}: both HFR and NIN ID are missing",
                        sanitizeForLog(facility.getFacilityId()));
                return;
            }
            // A user already named after either identifier is in sync: HFR is preferred for new
            // users, but one created under the NIN is not renamed just because an HFR was added.
            String matchedCode = matchedEmployee == null ? null : codeOf(matchedEmployee);
            usernameMatches = matchedEmployee != null
                    && ((hasNin && matchedCode.equals(nin.trim())) || (hasHfr && matchedCode.equals(hfr.trim())));
            updatingHfr = hasHfr;
        }

        String facilityId = facility.getFacilityId();
        if (matchedEmployee == null) {
            boolean created = hrmsService.createFacilityPOCEmployee(facility, requestInfo);
            if (!created) {
                log.warn("Failed to create POC user for facility {}", sanitizeForLog(facilityId));
                return;
            }
            log.info("Created POC user {} for facility {}", sanitizeForLog(username), sanitizeForLog(facilityId));
            if (!active) {
                // HRMS always creates employees active, so an inactive PoC user takes a second call.
                Employee createdEmployee = hrmsUtils.getEmployeeByBoundaryCode(requestInfo, boundaryCode);
                if (createdEmployee != null) {
                    deactivatePocEmployee(createdEmployee, username, facilityId, requestInfo);
                } else {
                    log.warn("Created POC user {} for facility {} but could not find it to deactivate",
                            sanitizeForLog(username), sanitizeForLog(facilityId));
                }
            }
            return;
        }

        // The username always follows the facility identifier, whatever the ONM state. A rename
        // never activates the user and never touches the password.
        if (!usernameMatches) {
            renamePocEmployeeAndSyncFacility(matchedEmployee, username, facility, tenantId, requestInfo,
                    isAnganwadi, updatingHfr);
        }
        if (active) {
            activatePocUser(matchedEmployee, username, facility, facilityDetails, requestInfo);
        }
    }

    /** The column's trimmed value when it is set (blank meaning cleared), else the fallback. */
    private static String preferColumn(String column, String fallback) {
        if (column == null) {
            return fallback;
        }
        String trimmed = column.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String codeOf(Employee employee) {
        return employee.getCode() == null ? "" : employee.getCode().trim();
    }

    /**
     * True when the employee, its user record, or its employeeStatus indicate an inactive POC.
     */
    private boolean isPocEmployeeInactive(Employee employee) {
        boolean employeeInactive = Boolean.FALSE.equals(employee.getIsActive());
        boolean userInactive = employee.getUser() == null
                || employee.getUser().getActive() == null || !employee.getUser().getActive();
        boolean statusInactive = "INACTIVE".equalsIgnoreCase(employee.getEmployeeStatus());
        return employeeInactive || userInactive || statusInactive;
    }

    /**
     * Activates an inactive POC user and sets its derived password. The password is set only on
     * this transition: an already-active user keeps the password its PoC is using.
     */
    private void activatePocUser(Employee employee, String username, Facility facility,
                                 HealthFacilityDetails facilityDetails, RequestInfo requestInfo) {
        String facilityId = facility.getFacilityId();
        if (!isPocEmployeeInactive(employee)) {
            log.info("HRMS POC user {} is already active for facility {}",
                    sanitizeForLog(username), sanitizeForLog(facilityId));
            return;
        }
        try {
            // Derived first, so a failure leaves the user inactive rather than active with an
            // unknown password.
            String password = PocPassword.derive(facilityDetails.getPocName(), facilityDetails.getPocContact());

            employee.getUser().setActive(true);
            employee.setIsActive(true);
            employee.setEmployeeStatus("EMPLOYED");
            employee.setReActivateEmployee(true);

            EmployeeRequest employeeRequest = EmployeeRequest.builder()
                    .requestInfo(requestInfo)
                    .employees(List.of(employee))
                    .build();
            List<Employee> updatedEmployees = hrmsUtils.updateHRMSUser(employeeRequest);
            if (updatedEmployees == null || updatedEmployees.isEmpty()) {
                log.warn("Failed to activate HRMS POC user {} for facility {}",
                        sanitizeForLog(username), sanitizeForLog(facilityId));
                return;
            }
            log.info("Activated HRMS POC user {} for facility {}", sanitizeForLog(username), sanitizeForLog(facilityId));
            hrmsService.setUserPassword(employee.getUser(), password, requestInfo);
        } catch (Exception e) {
            log.error("Error activating HRMS POC user {} for facility {}: {}",
                    sanitizeForLog(username), sanitizeForLog(facilityId), e.getMessage(), e);
        }
    }

    /**
     * Resolves the facility identifier used as HRMS username/employee code.
     * Prefers HFR ID over NIN ID; checks both top-level facility fields and nested facilityDetails.
     */
    private String resolveFacilityIdentifier(Facility facility, HealthFacilityDetails facilityDetails) {
        if (facility.getHfrId() != null && !facility.getHfrId().trim().isBlank()) {
            return facility.getHfrId().trim();
        }
        if (facilityDetails != null && facilityDetails.getHfrId() != null && !facilityDetails.getHfrId().isBlank()) {
            return facilityDetails.getHfrId().trim();
        }
        if (facility.getNinId() != null && !facility.getNinId().trim().isBlank()) {
            return facility.getNinId().trim();
        }
        if (facilityDetails != null && facilityDetails.getNinId() != null && !facilityDetails.getNinId().isBlank()) {
            return facilityDetails.getNinId().trim();
        }
        return null;
    }

    /**
     * Updates a facility after validating existence, MDMS values, and boundaries.
     * Pushes the update request to the Kafka topic for persistence.
     *
     * @param request FacilityUpdateRequest
     * @return updated facility data
     */
    public Facility updateFacility(FacilityUpdateRequest request) {
        log.trace("Entering updateFacility method");
        FacilityUpdateRequestFacilityUpdate update = request.getFacilityUpdate();

        if (update.getFacilityId() == null || update.getTenantId() == null) {
            log.error("Update request missing facilityId or tenantId");
            throw new IllegalArgumentException("facilityId and tenantId must be provided for update");
        }

        log.info("Updating facility {} for tenant {}", update.getFacilityId(), update.getTenantId());
        validateFacilityEditAuthorization(request.getRequestInfo());

        // Check if the facility exists in DB before attempting an update
        String fetchFullFacilitySql = "SELECT fac.*, " +
                " (SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive " +
                " FROM facility fac WHERE fac.id = ? AND fac.tenant_id = ?";
        Facility existingFacility;
        try {
            existingFacility = jdbcTemplate.queryForObject(fetchFullFacilitySql, new Object[]{update.getFacilityId(), update.getTenantId()}, facilityRowMapper.rowMapper);
        } catch (EmptyResultDataAccessException e) {
            log.warn("Facility {} not found for tenant {}, returning null", update.getFacilityId(), update.getTenantId());
            return null;
        }
        FacilityAddress address = update.getAddress();
        if(address !=null && existingFacility!=null && existingFacility.getAddress()!=null){
            address.setAddressId(existingFacility.getAddress().getAddressId());
        }

        try{
            String decryptedMobileNumber = decryptMobileNumber(existingFacility.getFacilityPocPhone());
            if(decryptedMobileNumber!=null && !decryptedMobileNumber.isBlank()){
                existingFacility.setFacilityPocPhone(decryptedMobileNumber);
            }
        }
        catch(Exception e){}

        // The ONM-ready branches below act on what the caller asked for. Read it before the merge,
        // which fills an omitted flag from the stored row so the persister doesn't null it.
        Boolean requestedOnmReady = update.getIsOnmReady();
        FacilityUpdateMerger.fillOmittedFromStored(update, existingFacility);
        // After the merge every identifier on the request is the value that will be saved: a blank
        // one is a deliberate clear, and from here on validation and the HRMS sync see exactly that.
        FacilityUpdateMerger.normalizeIdentifiers(update);

        // Normalize facility name (trim + collapse multiple spaces) before mapping
        if (update.getFacilityName() != null) {
            update.setFacilityName(
                    update.getFacilityName()
                            .trim()
                            .replaceAll("\\s+", " ")
            );
        }

        Facility facility = new Facility();
        facility.setFacilityId(update.getFacilityId());
        facility.setTenantId(update.getTenantId());
        facility.setFacilityCategory(update.getFacilityCategory());
        facility.setFacilityType(update.getFacilityType());
        facility.setFacilitySubtype(update.getFacilitySubtype());
        facility.setFacilityName(update.getFacilityName()!=null ? update.getFacilityName().trim() : update.getFacilityName());
        facility.setAddress(update.getAddress());
        facility.setAdditionalDetails(update.getAdditionalDetails());
        facility.setBoundaryCode(update.getBoundaryCode());
        facility.setFacilityDetails(update.getFacilityDetails());
        facility.setFacilityPocName(update.getPocName());
        facility.setFacilityPocPhone(update.getPocContact());
        facility.setFacilityPocEmail(update.getPocEmail());
        facility.setFacilityPocUsername(update.getFacilityPocUsername());
        facility.setHfrId(update.getHfrId());
        facility.setNinId(update.getNinId());
        facility.setFacilityStatus(update.getStatus());
        facility.setIsActive(update.getIsActive());
        facility.setUserId(update.getUserId());
        facility.setIsOnmReady(update.getIsOnmReady());
        facility.setSolarInstallationDate(
                update.getSolarInstallationDate() != null ? update.getSolarInstallationDate() : existingFacility.getSolarInstallationDate());
        facility.setRmsInstallationDate(
                update.getRmsInstallationDate() != null ? update.getRmsInstallationDate() : existingFacility.getRmsInstallationDate());
        facility.setSolarSystemCapacityKwp(
                update.getSolarSystemCapacityKwp() != null ? update.getSolarSystemCapacityKwp() : existingFacility.getSolarSystemCapacityKwp());

        FacilityMappedVendorHelper.mergeMappedVendorFromUpdate(facility, update, existingFacility);
        FacilityMappedVendorHelper.syncToAdditionalDetails(facility);
        update.setAdditionalDetails(facility.getAdditionalDetails());
        update.setMappedVendorName(facility.getMappedVendorName());
        update.setMappedVendorUserName(facility.getMappedVendorUserName());

        // Already merged and normalized: falling back to the stored value here would validate a
        // cleared identifier as if it were still set.
        String effectiveCategory = firstNonBlank(update.getFacilityCategory(), existingFacility.getFacilityCategory());
        String effectiveHfrId = update.getHfrId();
        String effectiveNinId = update.getNinId();
        validateCategoryBasedIdentifiers(effectiveCategory, effectiveHfrId, effectiveNinId);

        validateAnganwadiPocUsernamePresent(effectiveCategory, facility.getFacilityPocUsername(), update.getTenantId());

        // Only values this update introduces are checked: unchanged ones already belong to this
        // facility (and to its own HRMS user), and re-checking them would block unrelated edits on
        // facilities saved before this rule existed.
        Set<String> unchangedIdentifiers = new HashSet<>(
                identifiersOf(existingFacility).valuesByField().values());
        validateIdentifiersUnique(
                List.of(identifiersOf(facility.getFacilityName(), effectiveHfrId, effectiveNinId,
                        facility.getFacilityPocUsername())),
                update.getTenantId(), update.getFacilityId(), unchangedIdentifiers, request.getRequestInfo()
        );

        // Validate with MDMS and boundary APIs
        log.info("Validating facility update against MDMS and boundaries");
        facilityMdmsValidator.validateAgainstMDMS(List.of(facility), update.getTenantId(), request.getRequestInfo());
        if (facility.getBoundaryCode() != null) {
            log.debug("Validating boundary code: {}", facility.getBoundaryCode());
            boundaryValidator.validateBoundaries(
                    Set.of(facility.getBoundaryCode()),
                    update.getTenantId(),
                    request.getRequestInfo());
        }
        // Checked with everything else, before anything is written.
        String newBlockBoundaryCode = resolveRequestedBlock(update, existingFacility, request.getRequestInfo());

        if (facility.getWfStatus() == null) facility.setWfStatus("UPDATED");
        if (facility.getIsActive() == null) facility.setIsActive(existingFacility.getIsActive());
        // Keep the persisted payload in sync with the resolved is_active so an update
        // without isActive does not overwrite the existing value with null.
        update.setIsActive(facility.getIsActive());

        // If the facility is being deactivated (is_active=false), it can no longer be ONM ready.
        // Force is_onm_ready=false so it is persisted, and so the update flows through the
        // non ONM-ready branch (POC/complainant deactivation + Kibana index deletion).
        if (Boolean.FALSE.equals(facility.getIsActive())) {
            log.info("Facility {} is being deactivated (is_active=false); forcing is_onm_ready=false",
                    sanitizeForLog(update.getFacilityId()));
            facility.setIsOnmReady(false);
            update.setIsOnmReady(false);
            requestedOnmReady = false;
        }

        // A District/Block change goes first, so the PoC sync, the localizations and the Kafka push
        // below all see the new boundary code. It throws if any step fails, before the push.
        if (newBlockBoundaryCode != null) {
            if (applyFacilityBlockBoundaryChange(existingFacility, update.getFacilityId(), update.getTenantId(),
                    newBlockBoundaryCode, request.getRequestInfo()) == null) {
                throw new CustomException("FACILITY_NOT_FOUND",
                        "Facility " + update.getFacilityId() + " disappeared while its boundary was being changed");
            }
            facility.setBoundaryCode(existingFacility.getBoundaryCode());
        }

        // The Facility node in the boundary tree backs the facility pickers, so an inactive facility
        // must not have one. Runs after the block move so it acts on the final code, and throws before the push.
        syncFacilityBoundaryWithActiveStatus(existingFacility, facility.getIsActive(), update.getTenantId(),
                request.getRequestInfo());

        // If POC details are updated AND facility is isOnmReady=true
        boolean isPocDetailsUpdated = checkPOCDetailsUpdated(existingFacility, facility);
        if(isPocDetailsUpdated){
            updatedHRMSUser(request, existingFacility, facility);
        }

        // Create localization messages for each facility boundary (code: Boundary_{facilityBoundaryCode})
        upsertFacilityBoundaryLocalizations(List.of(facility), request.getRequestInfo());

        log.info("Pushing facility update to Kafka");
        facilityRepository.pushUpdateFacility(request);
        boolean mappedVendorUpdated = FacilityMappedVendorHelper.hasMappedVendorUpdateInPayload(update);

        // The facility as it now stands, for the PoC user sync below.
        Facility facilityForProcessing = Facility.builder()
                    .facilityId(facility.getFacilityId())
                    .tenantId(facility.getTenantId())
                    .facilityCategory(facility.getFacilityCategory() != null ? facility.getFacilityCategory() : existingFacility.getFacilityCategory())
                    .facilityType(facility.getFacilityType() != null ? facility.getFacilityType() : existingFacility.getFacilityType())
                    .facilitySubtype(facility.getFacilitySubtype() != null ? facility.getFacilitySubtype() : existingFacility.getFacilitySubtype())
                    .facilityName(facility.getFacilityName() != null ? facility.getFacilityName() : existingFacility.getFacilityName())
                    .facilityOwnership(existingFacility.getFacilityOwnership())
                    .facilityRegion(existingFacility.getFacilityRegion())
                    .facilityPocName(facility.getFacilityPocName()!=null && !facility.getFacilityPocName().isBlank() ? facility.getFacilityPocName(): existingFacility.getFacilityPocName())
                    .facilityPocPhone(facility.getFacilityPocPhone()!=null && !facility.getFacilityPocPhone().isBlank() ? facility.getFacilityPocPhone(): existingFacility.getFacilityPocPhone())
                    .facilityPocEmail(facility.getFacilityPocEmail()!=null && !facility.getFacilityPocEmail().isBlank() ? facility.getFacilityPocEmail(): existingFacility.getFacilityPocEmail())
                    .facilityPocUsername(facility.getFacilityPocUsername())
                    .hfrId(facility.getHfrId())
                    .ninId(facility.getNinId())
                    .userId(facility.getUserId()!=null && !facility.getUserId().isBlank() ? facility.getUserId(): existingFacility.getUserId())
                    .address(facility.getAddress() != null ? facility.getAddress() : existingFacility.getAddress())
                    // A copy without the PoC and identifier keys: the merged columns above are the
                    // truth, so a stale copy in the details can't bring a cleared identifier back.
                    // The sync writes working values into it; they don't reach Kibana or the response.
                    .facilityDetails(FacilityUpdateMerger.withoutPocFields(
                            facility.getFacilityDetails() != null ? facility.getFacilityDetails() : existingFacility.getFacilityDetails()))
                    .additionalDetails(facility.getAdditionalDetails() != null ? facility.getAdditionalDetails() : existingFacility.getAdditionalDetails())
                    .boundaryCode(facility.getBoundaryCode() != null ? facility.getBoundaryCode() : existingFacility.getBoundaryCode())
                    .isOnmReady(Boolean.TRUE.equals(update.getIsOnmReady()))
                    .isActive(facility.getIsActive() != null ? facility.getIsActive() : existingFacility.getIsActive())
                    .facilityStatus(facility.getFacilityStatus() != null ? facility.getFacilityStatus() : existingFacility.getFacilityStatus())
                    .build();

        try{
            String decryptedMobileNumber = decryptMobileNumber(facilityForProcessing.getFacilityPocPhone());
            if(decryptedMobileNumber!=null && !decryptedMobileNumber.isBlank()){
                facilityForProcessing.setFacilityPocPhone(decryptedMobileNumber);
            }
        }
        catch(Exception e){}

        // On every update: create the PoC user if missing and keep its username on the current
        // identifier. Activation happens only when the caller asks for ONM ready. Swallow failures
        // so a transient HRMS/user-service outage doesn't fail the update after it was persisted.
        try {
            syncPocUser(facilityForProcessing, update.getTenantId(), request.getRequestInfo(),
                    facilityForProcessing.getFacilityPocPhone(), Boolean.TRUE.equals(requestedOnmReady));
        } catch (Exception e) {
            log.error("Error syncing POC user for facility {}: {}",
                    sanitizeForLog(update.getFacilityId()), e.getMessage(), e);
        }

        if (Boolean.TRUE.equals(requestedOnmReady)) {
            log.info("Facility {} is marked as ONM ready, pushing to Kibana", update.getFacilityId());

            // Check if facility already exists in Kibana, if not then push
//            boolean existsInKibana = facilityKibanaMapper.existsInKibana(
//                    update.getFacilityId(),
//                    update.getTenantId(),
//                    request.getRequestInfo()
//            );

//            if (existsInKibana) {
//                log.info("Facility {} already exists in Kibana, skipping push", sanitizeForLog(update.getFacilityId()));
//                return facility;
//            }

            // Only update mutable Kibana display fields during facility update.
            Facility facilityForKibanaUpdate = Facility.builder()
                    .facilityId(facility.getFacilityId())
                    .tenantId(facility.getTenantId())
                    .facilityCategory(facility.getFacilityCategory() != null ? facility.getFacilityCategory() : existingFacility.getFacilityCategory())
                    .facilityType(facility.getFacilityType() != null ? facility.getFacilityType() : existingFacility.getFacilityType())
                    .facilitySubtype(facility.getFacilitySubtype() != null ? facility.getFacilitySubtype() : existingFacility.getFacilitySubtype())
                    .facilityName(facility.getFacilityName() != null ? facility.getFacilityName() : existingFacility.getFacilityName())
                    .facilityCategory(existingFacility.getFacilityCategory()) // Not in update request, use existing
                    .facilityOwnership(existingFacility.getFacilityOwnership()) // Not in update request, use existing
                    .facilityRegion(existingFacility.getFacilityRegion()) // Not in update request, use existing
                    .address(facility.getAddress() != null ? facility.getAddress() : existingFacility.getAddress())
                    .facilityDetails(facility.getFacilityDetails() != null ? facility.getFacilityDetails() : existingFacility.getFacilityDetails())
                    .additionalDetails(facility.getAdditionalDetails() != null ? facility.getAdditionalDetails() : existingFacility.getAdditionalDetails())
                    .mappedVendorName(facility.getMappedVendorName())
                    .mappedVendorUserName(facility.getMappedVendorUserName())
                    .boundaryCode(facility.getBoundaryCode() != null ? facility.getBoundaryCode() : existingFacility.getBoundaryCode())
                    .isOnmReady(true) // Set from update request
                    .facilityPocName(facility.getFacilityPocName()!=null && !facility.getFacilityPocName().isBlank() ? facility.getFacilityPocName(): existingFacility.getFacilityPocName())
                    .facilityPocPhone(facility.getFacilityPocPhone()!=null && !facility.getFacilityPocPhone().isBlank() ? facility.getFacilityPocPhone(): existingFacility.getFacilityPocPhone())
                    .facilityPocEmail(facility.getFacilityPocEmail()!=null && !facility.getFacilityPocEmail().isBlank() ? facility.getFacilityPocEmail(): existingFacility.getFacilityPocEmail())
                    .facilityPocUsername(facility.getFacilityPocUsername())
                    .hfrId(facility.getHfrId())
                    .ninId(facility.getNinId())
                    .userId(facility.getUserId()!=null && !facility.getUserId().isBlank() ? facility.getUserId(): existingFacility.getUserId())
                    .facilityType(facility.getFacilityType() != null ? facility.getFacilityType() : existingFacility.getFacilityType())
                    .isActive(facility.getIsActive() != null ? facility.getIsActive() : existingFacility.getIsActive())
                    .build();

            FacilityKibanaIndex kibanaIndex = facilityKibanaMapper.toKibanaIndexForFacilityUpdate(
                    facilityForKibanaUpdate, request.getRequestInfo(), mappedVendorUpdated);
            facilityRepository.pushToKibana(kibanaIndex);
            log.info("Facility {} pushed to Kibana successfully", sanitizeForLog(update.getFacilityId()));
        } else if (Boolean.FALSE.equals(requestedOnmReady)) {
            // Facility marked as non ONM-ready: deactivate the HRMS POC user (if any) and
            // remove the facility document from the Kibana/Elasticsearch index (if present).
            log.info("Facility {} marked as non ONM-ready, deactivating POC user and removing Kibana index",
                    sanitizeForLog(update.getFacilityId()));
            deactivateFacilityPOCUser(request, facilityForProcessing);
            facilityKibanaMapper.deleteKibanaIndexByFacilityId(update.getFacilityId(), update.getTenantId());
        } else if (mappedVendorUpdated) {
            Facility facilityForKibanaUpdate = Facility.builder()
                    .facilityId(facility.getFacilityId())
                    .tenantId(facility.getTenantId())
                    .facilityName(firstNonBlank(facility.getFacilityName(), existingFacility.getFacilityName()))
                    .facilityType(firstNonBlank(facility.getFacilityType(), existingFacility.getFacilityType()))
                    .facilityCategory(firstNonBlank(facility.getFacilityCategory(), existingFacility.getFacilityCategory()))
                    .mappedVendorName(facility.getMappedVendorName())
                    .mappedVendorUserName(facility.getMappedVendorUserName())
                    .facilityDetails(facility.getFacilityDetails() != null ? facility.getFacilityDetails() : existingFacility.getFacilityDetails())
                    .additionalDetails(facility.getAdditionalDetails())
                    .isActive(facility.getIsActive() != null ? facility.getIsActive() : existingFacility.getIsActive())
                    .build();
            FacilityKibanaIndex kibanaIndex = facilityKibanaMapper.toKibanaIndexForFacilityUpdate(
                    facilityForKibanaUpdate, request.getRequestInfo(), true);
            if (kibanaIndex != null) {
                facilityRepository.pushToKibana(kibanaIndex);
                log.info("Facility {} mapped-vendor fields pushed to Kibana", sanitizeForLog(update.getFacilityId()));
            }
        }
        
        log.info("Successfully updated facility {}", update.getFacilityId());
        // FACILITY_UPDATE analytics event (best-effort, never throws). Built separately rather
        // than reusing `facility`: boundaryCode is read-only on the update payload, so the state
        // lookup needs the persisted one, and `facility` is the API response.
        facilityAnalyticsService.publishUpdateEvent(request.getRequestInfo(), Facility.builder()
                .facilityId(update.getFacilityId())
                .tenantId(update.getTenantId())
                .boundaryCode(firstNonBlank(facility.getBoundaryCode(), existingFacility.getBoundaryCode()))
                .build());
        log.trace("Exiting updateFacility method");
        return facility;
    }

    @Transactional(rollbackFor = Exception.class)
    public Facility updateFacilityBlockBoundary(FacilityBlockUpdateRequest request) {
        log.trace("Entering updateFacilityBlockBoundary method");
        FacilityBlockUpdate blockUpdate = request.getFacilityBlockUpdate();
        if (blockUpdate == null) {
            throw new IllegalArgumentException("FacilityBlockUpdate payload is required");
        }
        if (blockUpdate.getFacilityId() == null || blockUpdate.getFacilityId().isBlank()
                || blockUpdate.getTenantId() == null || blockUpdate.getTenantId().isBlank()
                || blockUpdate.getNewBlockBoundaryCode() == null || blockUpdate.getNewBlockBoundaryCode().isBlank()) {
            throw new IllegalArgumentException("facility_id, tenant_id and new_block_boundary_code must be provided");
        }

        validateFacilityEditAuthorization(request.getRequestInfo());

        Facility existingFacility = getFacilityFromDb(blockUpdate.getFacilityId(), blockUpdate.getTenantId());
        if (existingFacility == null) {
            log.warn("Facility {} not found for tenant {}", blockUpdate.getFacilityId(), blockUpdate.getTenantId());
            return null;
        }

        boundaryValidator.validateBoundaries(
                Set.of(blockUpdate.getNewBlockBoundaryCode()),
                blockUpdate.getTenantId(),
                request.getRequestInfo()
        );

        Facility updated = applyFacilityBlockBoundaryChange(
                existingFacility,
                blockUpdate.getFacilityId(),
                blockUpdate.getTenantId(),
                blockUpdate.getNewBlockBoundaryCode(),
                request.getRequestInfo()
        );
        log.trace("Exiting updateFacilityBlockBoundary method");
        return updated;
    }

    @Transactional(rollbackFor = Exception.class)
    public Facility updateFacilityDistrictBoundary(FacilityDistrictUpdateRequest request) {
        log.trace("Entering updateFacilityDistrictBoundary method");
        FacilityDistrictUpdate districtUpdate = request.getFacilityDistrictUpdate();
        if (districtUpdate == null) {
            throw new IllegalArgumentException("FacilityDistrictUpdate payload is required");
        }
        if (districtUpdate.getFacilityId() == null || districtUpdate.getFacilityId().isBlank()
                || districtUpdate.getTenantId() == null || districtUpdate.getTenantId().isBlank()
                || districtUpdate.getNewDistrictBoundaryCode() == null || districtUpdate.getNewDistrictBoundaryCode().isBlank()
                || districtUpdate.getNewBlockBoundaryCode() == null || districtUpdate.getNewBlockBoundaryCode().isBlank()) {
            throw new IllegalArgumentException("facility_id, tenant_id, new_district_boundary_code and new_block_boundary_code must be provided");
        }

        String districtPrefix = districtUpdate.getNewDistrictBoundaryCode() + "_";
        if (!districtUpdate.getNewBlockBoundaryCode().startsWith(districtPrefix)) {
            throw new IllegalArgumentException(
                    "new_block_boundary_code must belong to new_district_boundary_code (expected prefix: " + districtPrefix + ")"
            );
        }

        validateFacilityEditAuthorization(request.getRequestInfo());

        Facility existingFacility = getFacilityFromDb(districtUpdate.getFacilityId(), districtUpdate.getTenantId());
        if (existingFacility == null) {
            log.warn("Facility {} not found for tenant {}", districtUpdate.getFacilityId(), districtUpdate.getTenantId());
            return null;
        }

        boundaryValidator.validateBoundaries(
                Set.of(districtUpdate.getNewDistrictBoundaryCode(), districtUpdate.getNewBlockBoundaryCode()),
                districtUpdate.getTenantId(),
                request.getRequestInfo()
        );

        Facility updated = applyFacilityBlockBoundaryChange(
                existingFacility,
                districtUpdate.getFacilityId(),
                districtUpdate.getTenantId(),
                districtUpdate.getNewBlockBoundaryCode(),
                request.getRequestInfo()
        );
        log.trace("Exiting updateFacilityDistrictBoundary method");
        return updated;
    }

    /**
     * The block an update moves the facility to, once checked; null when the update doesn't move it
     * (no {@code blockBoundaryCode}, or the block it already sits under).
     *
     * <p>The block must exist, be a {@code Block}-level boundary, and be in the facility's state. A
     * district change needs nothing more: it is a block in another district.
     */
    String resolveRequestedBlock(FacilityUpdateRequestFacilityUpdate update, Facility existingFacility,
                                 RequestInfo requestInfo) {
        String block = update.getBlockBoundaryCode() == null ? null : update.getBlockBoundaryCode().trim();
        if (block == null || block.isEmpty()
                || (block + "_" + update.getFacilityId()).equals(existingFacility.getBoundaryCode())) {
            return null;
        }
        boundaryValidator.validateBoundaries(Set.of(block), update.getTenantId(), requestInfo);

        Map<String, String> newChain;
        Map<String, String> oldChain;
        try {
            newChain = boundaryUtil.ancestryOf(block);
            String oldBlock = deriveParentBlockBoundaryCode(existingFacility.getBoundaryCode(), update.getFacilityId());
            oldChain = oldBlock == null ? Map.of() : boundaryUtil.ancestryOf(oldBlock);
        } catch (JsonProcessingException e) {
            throw new CustomException("BOUNDARY_LOOKUP_FAILED", "Could not read the boundary hierarchy: " + e.getMessage());
        }
        if (!block.equals(newChain.get("block"))) {
            throw new CustomException("INVALID_BLOCK_BOUNDARY",
                    "Boundary " + block + " is not a block; a facility can only be placed under a block");
        }
        String oldState = oldChain.get("state");
        if (oldState != null && !oldState.equals(newChain.get("state"))) {
            throw new CustomException("FACILITY_STATE_CHANGE_NOT_ALLOWED",
                    "Block " + block + " is in a different state; a facility's state can't be changed");
        }
        return block;
    }

    /**
     * Re-keys a facility to {@code <newBlock>_<facilityId>} and moves everything keyed on the code.
     *
     * <p>Every step but the row update is a call to another service, and none of those can be
     * rolled back. So the steps are ordered to make a retry finish the job instead: each one is
     * idempotent, the facility row changes only after HRMS and im-services have moved, and the old
     * boundary - the only destructive step - is removed last. A failure anywhere throws, and
     * resubmitting the same change completes it.
     *
     * <ol>
     *   <li>Create the new facility boundary under the block.</li>
     *   <li>Move every HRMS jurisdiction on the old code: the PoC user, the vendors' resolvers,
     *       anyone scoped to the facility.</li>
     *   <li>Re-key the facility's incidents in im-services.</li>
     *   <li>Update the facility row, with last changed by / at.</li>
     *   <li>Localize the new code, and delete the old boundary if nothing else uses it.</li>
     * </ol>
     */
    private Facility applyFacilityBlockBoundaryChange(
            Facility existingFacility,
            String facilityId,
            String tenantId,
            String newBlockBoundaryCode,
            RequestInfo requestInfo) {
        String oldFacilityBoundaryCode = existingFacility.getBoundaryCode();
        String updatedFacilityBoundaryCode = newBlockBoundaryCode + "_" + facilityId;
        if (updatedFacilityBoundaryCode.equals(existingFacility.getBoundaryCode())) {
            log.info("No boundary update needed for facility {} (boundary code unchanged)", facilityId);
            return existingFacility;
        }

        ensureFacilityBoundaryExists(updatedFacilityBoundaryCode, newBlockBoundaryCode, tenantId, requestInfo);
        moveHrmsJurisdictions(oldFacilityBoundaryCode, updatedFacilityBoundaryCode, facilityId, requestInfo);
        syncImIncidentBoundaryCodesForFacility(
                tenantId,
                facilityId,
                updatedFacilityBoundaryCode,
                newBlockBoundaryCode,
                requestInfo
        );

        String updatedBy = requestInfo != null && requestInfo.getUserInfo() != null
                ? requestInfo.getUserInfo().getUuid() : null;
        int updatedRows = jdbcTemplate.update(
                "UPDATE facility SET boundary_code = ?, updated_by = COALESCE(?, updated_by), updated_at = ? "
                        + "WHERE id = ? AND tenant_id = ?",
                updatedFacilityBoundaryCode,
                updatedBy,
                System.currentTimeMillis(),
                facilityId,
                tenantId
        );
        log.info("{} Rows updated for facility {} and tenant {}", updatedRows, facilityId, tenantId);
        if (updatedRows == 0) {
            log.warn("No rows updated for facility {} and tenant {}", facilityId, tenantId);
            return null;
        }

        existingFacility.setBoundaryCode(updatedFacilityBoundaryCode);
        upsertFacilityBoundaryLocalizations(List.of(existingFacility), requestInfo);
        cleanupOldFacilityBoundaryIfUnused(oldFacilityBoundaryCode, tenantId, requestInfo);
        log.info("Updated boundary code for facility {} to {}", facilityId, updatedFacilityBoundaryCode);
        return existingFacility;
    }

    /**
     * Rewrites every active HRMS jurisdiction on {@code oldCode} to {@code newCode}, keeping its
     * hierarchy, boundary type and roles. Employees are found with no role or status filter, so the
     * PoC user, each vendor's resolver and any facility-scoped user all move, inactive ones too.
     * Throws if HRMS can't be read or refuses an update.
     */
    void moveHrmsJurisdictions(String oldCode, String newCode, String facilityId, RequestInfo requestInfo) {
        if (oldCode == null || oldCode.isBlank()) {
            return;
        }
        List<Employee> holders = hrmsUtils.getEmployeesByBoundaryCode(requestInfo, oldCode);
        for (Employee employee : holders) {
            boolean moved = false;
            for (Jurisdiction jurisdiction : employee.getJurisdictions() == null
                    ? List.<Jurisdiction>of() : employee.getJurisdictions()) {
                if (oldCode.equals(jurisdiction.getBoundary())) {
                    jurisdiction.setBoundary(newCode);
                    moved = true;
                }
            }
            if (!moved) {
                continue;
            }
            // HRMS reads this flag unboxed on every active employee's update; search leaves it null.
            if (employee.getReActivateEmployee() == null) {
                employee.setReActivateEmployee(false);
            }
            List<Employee> updated = hrmsUtils.updateHRMSUser(EmployeeRequest.builder()
                    .requestInfo(requestInfo)
                    .employees(List.of(employee))
                    .build());
            if (updated == null || updated.isEmpty()) {
                throw new CustomException("FACILITY_REKEY_HRMS_FAILED",
                        "Could not move HRMS user " + employee.getCode() + " to the facility's new boundary. "
                                + "Nothing on the facility has changed yet; retry the change.");
            }
            log.info("Moved HRMS user {} from {} to {} for facility {}", sanitizeForLog(employee.getCode()),
                    sanitizeForLog(oldCode), sanitizeForLog(newCode), sanitizeForLog(facilityId));
        }
    }

    /**
     * Searches for facilities using filters like tenantId, name, hfrId, ninId, boundary, etc.
     * Supports pagination using limit and offset.
     *
     * @return List of facilities matching the filter
     */
    public List<Facility> searchFacilities(FacilitySearchRequest request) {
        log.trace("Entering searchFacilities method");
        log.info("Searching facilities with limit={}, offset={}", request.getLimit(), request.getOffset());
        QueryBuilderResult result = QueryBuilderUtil.buildWhereClause(request);
        log.debug("Built query with {} parameters", result.getParams().size());

        StringBuilder query = new StringBuilder(
                "SELECT facility.*, (SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r WHERE r.facilityid = facility.id AND r.tenantid = facility.tenant_id)) AS rms_inactive FROM facility");
        query.append(result.getWhereClause());
        query.append(" ORDER BY created_at DESC NULLS LAST LIMIT ? OFFSET ?");

        List<Object> allParams = new ArrayList<>(result.getParams());
        allParams.add(request.getLimit());
        allParams.add(request.getOffset());

        List<Facility> facilityList = jdbcTemplate.query(query.toString(), allParams.toArray(), facilityRowMapper.rowMapper);
        log.info("Found {} facilities matching search criteria", facilityList.size());
        log.trace("Exiting searchFacilities method");
        Map<String, Boundary> listBlock = boundaryUtil.getBoundaryByCode();
        for (Facility facility: facilityList){
            try{
                String decryptedMobileNumber = decryptMobileNumber(facility.getFacilityPocPhone());
                if(decryptedMobileNumber!=null && !decryptedMobileNumber.isBlank()){
                    facility.setFacilityPocPhone(decryptedMobileNumber);
                }
            }
            catch(Exception e){}
            String boundaryCode = facility.getBoundaryCode();
            if (boundaryCode != null && listBlock != null) {
                Boundary boundary = listBlock.get(boundaryCode);
                if (boundary != null) {
                    log.debug("✨ Enriching facility={} with state={}, district={} and block={}", facility.getFacilityId(), boundary.getState(), boundary.getDistrict(), boundary.getBlock());
                    boundary.setCode(boundaryCode);
                    facility.setBoundary(boundary);
                } else {
                    log.warn("⚠️ No boundary found for code={} in facility boundary={}", boundaryCode, facility.getFacilityId());
                }
            }
        }

        return facilityList;
    }

    /**
     * Searches for facilities using filters like multiple tenantIds, names, hfrIds, ninIds, boundaries, etc.
     * Supports pagination using limit and offset.
     *
     * @return List of facilities matching the filter
     */
    public List<Facility> bulkSearchFacilities(FacilityBulkSearchRequest request, FacilityScope scope, Map<String, Set<String>> levelFilters) {
        // Labels only the rows returned. Fetching the whole boundary tree on every call, to label
        // a page of ten, was the heaviest part of the request.
        return bulkSearchFacilitiesWithAddressAndBoundary(request, scope, levelFilters);
    }

    /**
     * Same bulk search as {@link #bulkSearchFacilities(FacilityBulkSearchRequest)} (SQL joins facility + address),
     * but resolves boundary hierarchy only for {@code boundary_code} values present on the result rows
     * via the boundary v2 API in batches — avoids loading the full boundary tree for large clients.
     * Request/response models are unchanged from bulk search.
     */
    public List<Facility> bulkSearchFacilitiesWithAddressAndBoundary(FacilityBulkSearchRequest request, FacilityScope scope, Map<String, Set<String>> levelFilters) {
        log.trace("Entering bulkSearchFacilitiesWithAddressAndBoundary method");
        List<Facility> facilityList = loadBulkFacilitiesWithAddressJoin(request, scope, levelFilters);
        Set<String> boundaryCodesOnRows = facilityList.stream()
                .map(Facility::getBoundaryCode)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());
        Map<String, Boundary> listBlock = boundaryUtil.getBoundaryMapForFacilityCodes(boundaryCodesOnRows);
        enrichFacilitiesWithBoundaries(facilityList, listBlock);
        log.trace("Exiting bulkSearchFacilitiesWithAddressAndBoundary method");
        return facilityList;
    }

    /**
     * Shared bulk SQL: facility rows with address fields from {@code facility_address}, POC phone decrypted.
     */
    /**
     * Resolves the client's state/district/block filters to facility codes.
     *
     * Called once per request by the controller and handed to both the search and the count, so
     * neither can be built from a different set than the other. Nothing is written back onto the
     * request: the criteria object stays exactly what the client sent.
     */
    public Map<String, Set<String>> resolveLevelFilters(FacilityBulkSearchRequest request) {
        return boundaryUtil.resolveLevelFilters(request.getFacilityBulkSearchCriteria());
    }

    private List<Facility> loadBulkFacilitiesWithAddressJoin(FacilityBulkSearchRequest request, FacilityScope scope, Map<String, Set<String>> levelFilters) {
        QueryBuilderResult result = QueryBuilderUtil.buildBulkWhereClause(
                request.getFacilityBulkSearchCriteria(), request.getRequestInfo(), configs.getOnmNonReadyAllowedRoles(), scope, levelFilters
        );

        StringBuilder query = new StringBuilder(
                "SELECT fac.*, " +
                        "fa.latitude AS latitude, " +
                        "fa.longitude AS longitude, " +
                        "fa.addressLine1 AS addressLine1, " +
                        "fa.addressLine2 AS addressLine2, " +
                        "fa.city AS city, " +
                        "fa.pincode AS pincode, " +
                        "fa.landmark AS landmark, " +
                        "(SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r " +
                        "WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive " +
                        "FROM facility fac");
        query.append(" LEFT JOIN facility_address fa ON fac.addressid = fa.id ");
        query.append(result.getWhereClause());
        query.append(buildBulkSearchOrderBy(request.getFacilityBulkSearchCriteria()));

        List<Object> allParams = new ArrayList<>(result.getParams());
        if (!Boolean.TRUE.equals(request.getFacilityBulkSearchCriteria().getSendNonPaginatedResponse())) {
            query.append(" LIMIT ? OFFSET ?");
            allParams.add(request.getFacilityBulkSearchCriteria().getLimit());
            allParams.add(request.getFacilityBulkSearchCriteria().getOffset());
        }

        log.info("Bulk Search Query: {}", query);
        log.info("Bulk Search Params count: {}", allParams.size());
        List<Facility> facilityList = jdbcTemplate.query(query.toString(), facilityRowMapperV2, allParams.toArray());
        // One egov-enc-service call for the page, not one per facility.
        List<String> phones = pocPhoneCipher.decryptAll(facilityList.stream()
                .map(Facility::getFacilityPocPhone)
                .collect(Collectors.toList()));
        for (int i = 0; i < facilityList.size(); i++) {
            facilityList.get(i).setFacilityPocPhone(phones.get(i));
        }
        return facilityList;
    }

    private void enrichFacilitiesWithBoundaries(List<Facility> facilityList, Map<String, Boundary> listBlock) {
        for (Facility facility : facilityList) {
            String boundaryCode = facility.getBoundaryCode();
            if (boundaryCode != null && listBlock != null) {
                Boundary boundary = listBlock.get(boundaryCode);
                if (boundary != null) {
                    log.debug("✨ Enriching facility={} with state={}, district={} and block={}", facility.getFacilityId(), boundary.getState(), boundary.getDistrict(), boundary.getBlock());
                    boundary.setCode(boundaryCode);
                    facility.setBoundary(boundary);
                } else {
                    log.warn("⚠️ No boundary found for code={} in facility boundary={}", boundaryCode, facility.getFacilityId());
                }
            }
        }
    }


    /**
     * Fetches a one-line summary of a facility using its ID.
     * If not found, returns null.
     *
     * @param facilityId unique ID of the facility
     * @return a FacilitySummary object
     */
    public FacilitySummary getFacilitySummary(String facilityId) {
        log.trace("Entering getFacilitySummary method for facility: {}", facilityId);
        String sql = "SELECT facility_name, facility_type FROM facility WHERE facility_id = ?";
        try {
            FacilitySummary summary = jdbcTemplate.queryForObject(sql, (rs, rowNum) -> {
                String name = rs.getString("facility_name");
                String type = rs.getString("facility_type");
                FacilitySummary result = new FacilitySummary();
                result.setSummary("Facility '" + name + "' is of type '" + type + "'.");
                return result;
            }, facilityId);
            log.debug("Retrieved facility summary for facility: {}", facilityId);
            log.trace("Exiting getFacilitySummary method");
            return summary;
        } catch (EmptyResultDataAccessException e) {
            log.warn("Facility summary not found for facility: {}", facilityId);
            return null;
        }
    }

    public int countFacilities(FacilitySearchRequest request) {
        log.trace("Entering countFacilities method");
        QueryBuilderResult result = QueryBuilderUtil.buildWhereClause(request);
        String query = "SELECT COUNT(*) FROM facility" + result.getWhereClause();
        int count = jdbcTemplate.queryForObject(query, Integer.class, result.getParams().toArray());
        log.debug("Facility count: {}", count);
        log.trace("Exiting countFacilities method");
        return count;
    }

    public int countFacilitiesForBulkSearch(FacilityBulkSearchRequest request, FacilityScope scope, Map<String, Set<String>> levelFilters) {
        log.trace("Entering countFacilitiesForBulkSearch method");
        QueryBuilderResult result = QueryBuilderUtil.buildBulkWhereClause(
                request.getFacilityBulkSearchCriteria(), request.getRequestInfo(), configs.getOnmNonReadyAllowedRoles(), scope, levelFilters
        );
        String query = "SELECT COUNT(*) FROM facility fac" + result.getWhereClause();
        int count = jdbcTemplate.queryForObject(query, Integer.class, result.getParams().toArray());
        log.debug("Bulk search facility count: {}", count);
        log.trace("Exiting countFacilitiesForBulkSearch method");
        return count;
    }

    /**
     * Sanitizes a string value for safe logging by removing control characters
     * that could be used for log injection attacks (newlines, carriage returns).
     *
     * @param value The string value to sanitize
     * @return null if input is null, otherwise the sanitized string with \r and \n replaced by spaces
     */
    private String sanitizeForLog(String value) {
        log.trace("Entering sanitizeForLog method");
        if (value == null) {
            log.trace("Exiting sanitizeForLog method, input was null");
            return null;
        }
        String result = value.replace('\r', ' ').replace('\n', ' ');
        log.trace("Exiting sanitizeForLog method");
        return result;
    }
    /**
     * One-off migration: when HFR is absent ({@code NULL} or blank), sets indexer {@code code} via Kafka:
     * {@code nin_id} if present, otherwise {@code facility_poc_username} when both HFR and NIN are absent.
     *
     * @return short summary string for operators
     */
    public String syncKibanaFacilityCodeFromNinWhereHfrMissing() {
        log.info("Starting Kibana code sync for facilities without HFR (nin or poc_username fallback)");
        String sql = "SELECT fac.*, "
                + "(SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r "
                + "WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive "
                + "FROM facility fac "
                + "WHERE (fac.hfr_id IS NULL OR TRIM(fac.hfr_id) = '') "
                + "AND ("
                + "  (fac.nin_id IS NOT NULL AND TRIM(fac.nin_id) <> '') "
                + "  OR ("
                + "    (fac.nin_id IS NULL OR TRIM(fac.nin_id) = '') "
                + "    AND fac.facility_poc_username IS NOT NULL "
                + "    AND TRIM(fac.facility_poc_username) <> ''"
                + "  )"
                + ")";

        RequestInfo migrationRequestInfo = new RequestInfo();
        List<Facility> facilities = jdbcTemplate.query(sql, facilityRowMapper.rowMapper);
        int pushed = 0;
        int failed = 0;
        int fromNin = 0;
        int fromPocUsername = 0;
        for (Facility facility : facilities) {
            try {
                String code = resolveIndexerCodeForHfrMissingMigration(facility);
                if (code == null) {
                    continue;
                }
                if (hasNonBlankTrimmed(facility.getNinId())) {
                    fromNin++;
                } else {
                    fromPocUsername++;
                }
                FacilityKibanaIndex patch = facilityKibanaMapper.toKibanaIndexPatchCode(
                        facility,
                        code,
                        migrationRequestInfo);
                if (patch != null) {
                    facilityRepository.pushToKibana(patch);
                    pushed++;
                    log.debug("Queued Kibana code patch for facilityId {}", sanitizeForLog(facility.getFacilityId()));
                }
            } catch (Exception e) {
                failed++;
                log.error("Failed Kibana code sync for facilityId {} tenantId {}: {}",
                        sanitizeForLog(facility.getFacilityId()),
                        sanitizeForLog(facility.getTenantId()),
                        e.getMessage(),
                        e);
            }
        }
        String summary = String.format(
                "Matched %d facilities (hfr absent; code from nin=%d, poc_username=%d); "
                        + "queued to indexer=%d; errors=%d",
                facilities.size(), fromNin, fromPocUsername, pushed, failed);
        log.info("Completed Kibana code sync: {}", summary);
        return summary;
    }

    /**
     * Operator reindex: rebuilds full Kibana/Elasticsearch payloads (including boundary hierarchy)
     * for existing facilities and pushes them to the indexer topic.
     */
    public FacilityKibanaReindexResponse reindexFacilitiesInKibana(FacilityKibanaReindexRequest request) {
        if (!configs.isFacilityKibanaReindexEnabled()) {
            throw new IllegalArgumentException(
                    "Facility Kibana reindex is disabled. Set facility.kibana.reindex.enabled=true to run."
            );
        }
        if (request == null || request.getRequestInfo() == null) {
            throw new IllegalArgumentException("RequestInfo is required");
        }

        boolean onmReadyOnly = request.getOnmReadyOnly() == null || Boolean.TRUE.equals(request.getOnmReadyOnly());
        List<Facility> facilities = loadFacilitiesForKibanaReindex(
                request.getTenantId(),
                request.getFacilityIds(),
                onmReadyOnly
        );

        log.info("Kibana reindex: tenantId={}, facilityIds={}, onmReadyOnly={}, scanned={}",
                request.getTenantId(),
                request.getFacilityIds() != null ? request.getFacilityIds().size() : 0,
                onmReadyOnly,
                facilities.size());

        FacilityKibanaReindexResponse response = FacilityKibanaReindexResponse.builder()
                .scanned(facilities.size())
                .errors(new ArrayList<>())
                .build();

        for (Facility facility : facilities) {
            if (facility.getBoundaryCode() == null || facility.getBoundaryCode().isBlank()) {
                response.setSkipped(response.getSkipped() + 1);
                log.warn("Skipping Kibana reindex for facility {}: boundary_code is blank", facility.getFacilityId());
                continue;
            }
            try {
                FacilityKibanaIndex kibanaIndex = facilityKibanaMapper.toKibanaIndex(facility, request.getRequestInfo());
                if (kibanaIndex == null) {
                    response.setSkipped(response.getSkipped() + 1);
                    continue;
                }
                facilityRepository.pushToKibana(kibanaIndex);
                response.setReindexed(response.getReindexed() + 1);
                log.debug("Queued Kibana reindex for facilityId {}", sanitizeForLog(facility.getFacilityId()));
            } catch (Exception e) {
                response.setFailed(response.getFailed() + 1);
                String message = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                log.error("Kibana reindex failed for facilityId {} tenantId {}: {}",
                        sanitizeForLog(facility.getFacilityId()),
                        sanitizeForLog(facility.getTenantId()),
                        message,
                        e);
                response.getErrors().add(FacilityBoundaryBackfillErrorItem.builder()
                        .facilityId(facility.getFacilityId())
                        .tenantId(facility.getTenantId())
                        .boundaryCode(facility.getBoundaryCode())
                        .message(message)
                        .build());
            }
        }

        log.info("Kibana reindex complete: scanned={}, reindexed={}, skipped={}, failed={}",
                response.getScanned(), response.getReindexed(), response.getSkipped(), response.getFailed());
        return response;
    }

    /**
     * Backfills {@code projectName} on facilities already present in the health facility index.
     * Scans the index, resolves each facility's project name from the project service (batched),
     * and patches only {@code Data.projectName} on documents whose value is missing or stale.
     */
    public FacilityProjectNameBackfillResponse backfillFacilityProjectNames(FacilityProjectNameBackfillRequest request) {
        if (!configs.isFacilityProjectNameBackfillEnabled()) {
            throw new IllegalArgumentException(
                    "Facility projectName backfill is disabled. Set facility.project-name.backfill.enabled=true to run.");
        }
        if (request == null || request.getRequestInfo() == null) {
            throw new IllegalArgumentException("RequestInfo is required");
        }

        final int projectFetchBatchSize = 100;
        String tenantId = request.getTenantId();
        int pageSize = (request.getBatchSize() != null && request.getBatchSize() > 0) ? request.getBatchSize() : 500;

        List<FacilityKibanaMapper.IndexedFacilityRef> refs =
                facilityKibanaMapper.fetchAllIndexedFacilities(tenantId, pageSize);

        FacilityProjectNameBackfillResponse response = FacilityProjectNameBackfillResponse.builder()
                .scanned(refs.size())
                .errors(new ArrayList<>())
                .build();

        if (refs.isEmpty()) {
            return response;
        }

        // Resolve project names in batches, grouped by tenant (project lookup is tenant-scoped).
        Map<String, String> projectNamesByFacilityId = new HashMap<>();
        Map<String, List<String>> facilityIdsByTenant = new LinkedHashMap<>();
        for (FacilityKibanaMapper.IndexedFacilityRef ref : refs) {
            String refTenant = ref.getTenantId() != null ? ref.getTenantId() : tenantId;
            facilityIdsByTenant.computeIfAbsent(refTenant, k -> new ArrayList<>()).add(ref.getFacilityId());
        }
        for (Map.Entry<String, List<String>> entry : facilityIdsByTenant.entrySet()) {
            String batchTenant = entry.getKey();
            List<String> ids = entry.getValue();
            for (int i = 0; i < ids.size(); i += projectFetchBatchSize) {
                List<String> batch = ids.subList(i, Math.min(i + projectFetchBatchSize, ids.size()));
                projectNamesByFacilityId.putAll(
                        facilityProjectClient.fetchProjectNamesByFacility(request.getRequestInfo(), batchTenant, batch));
            }
        }

        for (FacilityKibanaMapper.IndexedFacilityRef ref : refs) {
            String projectName = projectNamesByFacilityId.get(ref.getFacilityId());
            // No mapping found, or projectName already up to date → nothing to write.
            if (projectName == null || projectName.isBlank() || projectName.equals(ref.getProjectName())) {
                response.setSkipped(response.getSkipped() + 1);
                continue;
            }
            int updated = facilityKibanaMapper.updateProjectNameByFacilityId(
                    ref.getFacilityId(), ref.getTenantId(), projectName);
            if (updated > 0) {
                response.setUpdated(response.getUpdated() + 1);
            } else if (updated == 0) {
                response.setSkipped(response.getSkipped() + 1);
            } else {
                response.setFailed(response.getFailed() + 1);
                response.getErrors().add(FacilityBoundaryBackfillErrorItem.builder()
                        .facilityId(ref.getFacilityId())
                        .tenantId(ref.getTenantId())
                        .message("Elasticsearch _update_by_query failed")
                        .build());
            }
        }

        log.info("projectName backfill complete: scanned={}, updated={}, skipped={}, failed={}",
                response.getScanned(), response.getUpdated(), response.getSkipped(), response.getFailed());
        return response;
    }

    /**
     * Settles {@code mappedVendorName} / {@code mappedVendorUserName} on facilities that carry
     * none, reading the mapping back out of HRMS by boundary code.
     *
     * <p>Repairs the rows left behind by the two paths that used to drop the vendor: a facility
     * created before its vendor jurisdiction was assigned, and a vendor jurisdiction added through
     * vendor-registry whose sync never reached the facility. Both now settle the vendor themselves,
     * so this exists for the rows already written, not as part of any live flow.
     *
     * <p>Writes the row and, for indexed facilities, the Kibana document - the script in
     * {@code docs/mapVendorFromHrms.py} only ever touched the index, which left the row null and
     * the next full re-index free to drop the vendor again.
     */
    public FacilityMappedVendorBackfillResponse backfillFacilityMappedVendors(
            FacilityMappedVendorBackfillRequest request) {
        if (!configs.isFacilityMappedVendorBackfillEnabled()) {
            throw new IllegalArgumentException(
                    "Facility mappedVendor backfill is disabled. "
                            + "Set facility.mapped-vendor.backfill.enabled=true to run.");
        }
        if (request == null || request.getRequestInfo() == null) {
            throw new IllegalArgumentException("RequestInfo is required");
        }

        boolean onmReadyOnly = request.getOnmReadyOnly() == null || Boolean.TRUE.equals(request.getOnmReadyOnly());
        boolean dryRun = Boolean.TRUE.equals(request.getDryRun());

        List<Facility> candidates = loadFacilitiesForKibanaReindex(
                request.getTenantId(), request.getFacilityIds(), onmReadyOnly);

        // Only the rows actually missing a vendor: one already mapped is left alone, so a re-run
        // costs nothing and an operator can repeat it safely.
        List<Facility> pending = new ArrayList<>();
        for (Facility facility : candidates) {
            FacilityMappedVendorHelper.hydrateFromAdditionalDetails(facility);
            if (!FacilityMappedVendorHelper.hasMappedVendor(facility)) {
                pending.add(facility);
            }
        }

        FacilityMappedVendorBackfillResponse response = FacilityMappedVendorBackfillResponse.builder()
                .scanned(pending.size())
                .dryRun(dryRun)
                .errors(new ArrayList<>())
                .build();

        log.info("mappedVendor backfill: tenantId={}, onmReadyOnly={}, dryRun={}, loaded={}, missing={}",
                request.getTenantId(), onmReadyOnly, dryRun, candidates.size(), pending.size());

        for (Facility facility : pending) {
            String boundaryCode = facility.getBoundaryCode();
            if (boundaryCode == null || boundaryCode.isBlank()) {
                response.setSkipped(response.getSkipped() + 1);
                continue;
            }
            try {
                Employee mappedVendor =
                        hrmsUtils.getMappedVendorByBoundaryCode(request.getRequestInfo(), boundaryCode);
                if (mappedVendor == null) {
                    response.setSkipped(response.getSkipped() + 1);
                    continue;
                }
                User vendorUser = mappedVendor.getUser();
                String vendorUserName = firstNonBlank(
                        vendorUser != null ? vendorUser.getUserName() : null, mappedVendor.getCode());
                if (vendorUserName == null || vendorUserName.isBlank()) {
                    response.setSkipped(response.getSkipped() + 1);
                    continue;
                }

                if (dryRun) {
                    response.setUpdated(response.getUpdated() + 1);
                    log.info("mappedVendor backfill (dry run): would map {} onto facility {}",
                            sanitizeForLog(vendorUserName), sanitizeForLog(facility.getFacilityId()));
                    continue;
                }

                FacilityMappedVendorHelper.applyMappedVendor(
                        facility, vendorUser != null ? vendorUser.getName() : null, vendorUserName);
                persistMappedVendorOnRow(facility);

                // Only indexed facilities have a document to keep in step; a non ONM-ready one has
                // none, and pushing would create the document its own update path just deletes.
                if (Boolean.TRUE.equals(facility.getIsOnmReady())) {
                    FacilityKibanaIndex kibanaIndex = facilityKibanaMapper.toKibanaIndexForFacilityUpdate(
                            facility, request.getRequestInfo(), true);
                    if (kibanaIndex != null) {
                        facilityRepository.pushToKibana(kibanaIndex);
                    }
                }

                response.setUpdated(response.getUpdated() + 1);
                log.info("mappedVendor backfill: mapped {} onto facility {}",
                        sanitizeForLog(vendorUserName), sanitizeForLog(facility.getFacilityId()));
            } catch (Exception e) {
                response.setFailed(response.getFailed() + 1);
                String message = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                log.error("mappedVendor backfill failed for facilityId {} boundaryCode {}: {}",
                        sanitizeForLog(facility.getFacilityId()), sanitizeForLog(boundaryCode), message, e);
                response.getErrors().add(FacilityBoundaryBackfillErrorItem.builder()
                        .facilityId(facility.getFacilityId())
                        .tenantId(facility.getTenantId())
                        .boundaryCode(boundaryCode)
                        .message(message)
                        .build());
            }
        }

        log.info("mappedVendor backfill complete: scanned={}, updated={}, skipped={}, failed={}, dryRun={}",
                response.getScanned(), response.getUpdated(), response.getSkipped(),
                response.getFailed(), dryRun);
        return response;
    }

    /**
     * Writes the facility's {@code additional_details} straight to the row.
     *
     * <p>Direct rather than through the persister topic: the mapped vendor has no column of its
     * own, so the update topic would carry a whole facility payload rebuilt from this read, and
     * every field it failed to echo back would be overwritten. This touches the one column that
     * changed.
     */
    private void persistMappedVendorOnRow(Facility facility) {
        String additionalDetailsJson;
        try {
            additionalDetailsJson = ADDITIONAL_DETAILS_MAPPER.writeValueAsString(facility.getAdditionalDetails());
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(
                    "Could not serialise additional_details for facility " + facility.getFacilityId(), e);
        }
        jdbcTemplate.update(
                "UPDATE facility SET additional_details = ?::jsonb WHERE id = ? AND tenant_id = ?",
                additionalDetailsJson, facility.getFacilityId(), facility.getTenantId());
    }

    private List<Facility> loadFacilitiesForKibanaReindex(
            String tenantId,
            List<String> facilityIds,
            boolean onmReadyOnly
    ) {
        StringBuilder query = new StringBuilder(
                "SELECT fac.*, "
                        + "(SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r "
                        + "WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive "
                        + "FROM facility fac WHERE 1=1"
        );
        List<Object> params = new ArrayList<>();

        if (onmReadyOnly) {
            query.append(" AND fac.is_onm_ready = true");
        }
        if (tenantId != null && !tenantId.isBlank()) {
            query.append(" AND fac.tenant_id = ?");
            params.add(tenantId.trim());
        }
        if (facilityIds != null && !facilityIds.isEmpty()) {
            List<String> distinctIds = facilityIds.stream()
                    .filter(Objects::nonNull)
                    .map(String::trim)
                    .filter(id -> !id.isEmpty())
                    .distinct()
                    .collect(Collectors.toList());
            if (!distinctIds.isEmpty()) {
                query.append(" AND fac.id IN (")
                        .append(distinctIds.stream().map(id -> "?").collect(Collectors.joining(", ")))
                        .append(")");
                params.addAll(distinctIds);
            }
        }

        return jdbcTemplate.query(query.toString(), params.toArray(), facilityRowMapper.rowMapper);
    }

    /**
     * When HFR is missing: prefer {@code nin_id}, else {@code facility_poc_username}.
     */
    private String resolveIndexerCodeForHfrMissingMigration(Facility facility) {
        if (facility == null) {
            return null;
        }
        if (hasNonBlankTrimmed(facility.getHfrId())) {
            return null;
        }
        if (hasNonBlankTrimmed(facility.getNinId())) {
            return facility.getNinId().trim();
        }
        if (hasNonBlankTrimmed(facility.getFacilityPocUsername())) {
            return facility.getFacilityPocUsername().trim();
        }
        return null;
    }

    private static boolean hasNonBlankTrimmed(String value) {
        return value != null && !value.trim().isEmpty();
    }

    public void migrateFacilityData() {
        StringBuilder query = new StringBuilder(
                "SELECT fac.*, " +
                        "(SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r " +
                        "WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive " +
                        "FROM facility fac"
        );
        List<Object> allParams = new ArrayList<>();
        List<Facility> facilities = jdbcTemplate.query(query.toString(), allParams.toArray(), facilityRowMapper.rowMapper);
        for (Facility facilityDB : facilities){
            log.info("Before HF to migrate : {}", facilityDB);
            FacilityUpdateRequestFacilityUpdate facility = new FacilityUpdateRequestFacilityUpdate();
            facility.setFacilityId(facilityDB.getFacilityId());
            facility.setTenantId(facilityDB.getTenantId());
            facility.setFacilityType(facilityDB.getFacilityType());
            facility.setFacilitySubtype(facilityDB.getFacilitySubtype());
            facility.setFacilityName(facilityDB.getFacilityName());
            facility.setAddress(facilityDB.getAddress());
            facility.setAdditionalDetails(facilityDB.getAdditionalDetails());
            facility.setBoundaryCode(facilityDB.getBoundaryCode());
            HealthFacilityDetails details = facilityDB.getFacilityDetails();
            if (details != null) {
                if (facilityDB.getFacilityDetails().getPocName() != null
                        && !facilityDB.getFacilityDetails().getPocName().isBlank()) {
                    facility.setPocName(facilityDB.getFacilityDetails().getPocName());
                }
                if (facilityDB.getFacilityDetails().getPocEmail() != null
                        && !facilityDB.getFacilityDetails().getPocEmail().isBlank()) {
                    facility.setPocEmail(facilityDB.getFacilityDetails().getPocEmail());
                }
                if (facilityDB.getFacilityDetails().getHfrId() != null
                        && !facilityDB.getFacilityDetails().getHfrId().isBlank()) {
                    facility.setHfrId(facilityDB.getFacilityDetails().getHfrId());
                }
                if (facilityDB.getFacilityDetails().getNinId() != null
                        && !facilityDB.getFacilityDetails().getNinId().isBlank()) {
                    facility.setNinId(facilityDB.getFacilityDetails().getNinId());
                }
            }
            facility.setStatus("ACTIVE");
            facility.setUserId(facilityDB.getUserId());
            facility.setIsOnmReady(facilityDB.getIsOnmReady());

            // Carried over as-is; the update push encrypts it before persisting.
            if(facilityDB.getFacilityDetails()!=null && facilityDB.getFacilityDetails().getPocContact()!=null && !facilityDB.getFacilityDetails().getPocContact().isBlank()){
                facility.setPocContact(facilityDB.getFacilityDetails().getPocContact());
            } else {
                // facility_poc_phone is now also set by the persister query; fall back to the
                // current column value so this migration doesn't null it out. Safe to pass through
                // as-is even if already encrypted: PocPhoneCipher#encrypt is idempotent.
                facility.setPocContact(facilityDB.getFacilityPocPhone());
            }

            if (details != null) {
                details.setPocName(null);
                details.setPocContact(null);
                details.setPocEmail(null);
                details.setNinId(null);
                details.setHfrId(null);
                facility.setFacilityDetails(details);
            }

            FacilityUpdateRequest request = FacilityUpdateRequest.builder()
                    .facilityUpdate(facility)
                    .build();
            log.info("Final HF to migrate : {}", request.getFacilityUpdate());
            facilityRepository.pushUpdateFacility(request);
        }
    }

    /**
     * Operator script: finds every facility whose facility_poc_phone is still a plaintext
     * 10-digit number (an encrypted value from egov-enc-service is always much longer) and
     * re-persists it through the update-facility persister, which encrypts it on the way through
     * (see FacilityRepository#pushUpdateFacility). Every other column touched by that persister
     * query is carried over as-is from the current row so nothing else gets overwritten.
     */
    public String encryptFacilityPocPhone() {
        String query = "SELECT fac.*, " +
                "(SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r " +
                "WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive " +
                "FROM facility fac WHERE LENGTH(fac.facility_poc_phone) = 10";
        List<Facility> facilities = jdbcTemplate.query(query, facilityRowMapper.rowMapper);
        log.info("facility_poc_phone encryption script: {} facilities found with a plaintext 10-digit number", facilities.size());

        for (Facility facilityDB : facilities) {
            FacilityUpdateRequestFacilityUpdate facility = new FacilityUpdateRequestFacilityUpdate();
            facility.setFacilityId(facilityDB.getFacilityId());
            facility.setTenantId(facilityDB.getTenantId());
            facility.setFacilityCategory(facilityDB.getFacilityCategory());
            facility.setFacilityType(facilityDB.getFacilityType());
            facility.setFacilitySubtype(facilityDB.getFacilitySubtype());
            facility.setFacilityName(facilityDB.getFacilityName());
            facility.setAddress(facilityDB.getAddress());
            facility.setFacilityDetails(facilityDB.getFacilityDetails());
            facility.setAdditionalDetails(facilityDB.getAdditionalDetails());
            facility.setIsOnmReady(facilityDB.getIsOnmReady());
            facility.setSolarInstallationDate(facilityDB.getSolarInstallationDate());
            facility.setRmsInstallationDate(facilityDB.getRmsInstallationDate());
            facility.setSolarSystemCapacityKwp(facilityDB.getSolarSystemCapacityKwp());

            // Plaintext number carried over as-is; the update push encrypts it before persisting.
            facility.setPocContact(facilityDB.getFacilityPocPhone());

            FacilityUpdateRequest request = FacilityUpdateRequest.builder().facilityUpdate(facility).build();
            facilityRepository.pushUpdateFacility(request);
        }

        String summary = "Encrypted facility_poc_phone for " + facilities.size() + " facilities";
        log.info(summary);
        return summary;
    }

    /**
     * For encrypting a search criterion so it can be compared against the stored ciphertext (see
     * {@code QueryBuilderUtil}). Write paths must not call this — {@link FacilityRepository} encrypts
     * {@code facility_poc_phone} on every push.
     */
    public String encryptMobileNumber(String mobileNumber){
        return pocPhoneCipher.encrypt(mobileNumber);
    }

    public String decryptMobileNumber(String mobileNumber){
        return pocPhoneCipher.decrypt(mobileNumber);
    }

    public boolean checkPOCDetailsUpdated(Facility existingFacilityDetails, Facility requestFacilityDetails) {
        boolean isOnmReady = Boolean.TRUE.equals(requestFacilityDetails.getIsOnmReady());
        boolean pocDetailsUpdated = (!Objects.equals(existingFacilityDetails.getFacilityPocPhone(), requestFacilityDetails.getFacilityPocPhone()) ||
                !Objects.equals(existingFacilityDetails.getFacilityPocName(), requestFacilityDetails.getFacilityPocName()) ||
                !Objects.equals(existingFacilityDetails.getFacilityPocEmail(), requestFacilityDetails.getFacilityPocEmail()));
        return isOnmReady && pocDetailsUpdated;
    }

    public void updatedHRMSUser(FacilityUpdateRequest request, Facility existingFacilityDetails, Facility requestFacilityDetails){
        String normalizedCategory = existingFacilityDetails.getFacilityCategory() == null
                ? ""
                : existingFacilityDetails.getFacilityCategory().trim().toUpperCase(Locale.ROOT);
        boolean isAnganwadi = CATEGORY_ANGANWADI.equals(normalizedCategory);
        String username;
        if (isAnganwadi) {
            username = existingFacilityDetails.getFacilityPocUsername() !=null && !existingFacilityDetails.getFacilityPocUsername().trim().isBlank() ?
                    existingFacilityDetails.getFacilityPocUsername().trim() : "";
        } else {
            username = existingFacilityDetails.getHfrId() != null && !existingFacilityDetails.getHfrId().trim().isBlank()
                    ? existingFacilityDetails.getHfrId().trim()
                    : existingFacilityDetails.getNinId();
        }

        if(username!=null && !username.isEmpty()){
            Employee employee = hrmsUtils.getUserByUsername(request, username);
            if (employee != null) {
                User existingUser = employee.getUser();
                existingUser.setName(requestFacilityDetails.getFacilityPocName());
                existingUser.setMobileNumber(requestFacilityDetails.getFacilityPocPhone());
                existingUser.setEmailId(requestFacilityDetails.getFacilityPocEmail());
                EmployeeRequest employeeRequest = EmployeeRequest.builder().requestInfo(request.getRequestInfo()).employees(List.of(employee)).build();
                List<Employee> updatedEmployees = hrmsUtils.updateHRMSUser(employeeRequest);
                if (updatedEmployees != null && !updatedEmployees.isEmpty()) {
                    // User updated successfully
                    Employee employeeResp = updatedEmployees.get(0);
                    log.info("User with userId {} updated successfully", existingFacilityDetails.getUserId());
                }
            }
        }
    }

    /**
     * Deactivates the HRMS POC user associated with a facility when the facility is marked as
     * non ONM-ready. The username is resolved the same way it is created (POC username for ANGANWADI,
     * otherwise HFR ID falling back to NIN ID). If no HRMS user exists, this is a no-op.
     */
    public void deactivateFacilityPOCUser(FacilityUpdateRequest request, Facility existingFacilityDetails) {
        String normalizedCategory = existingFacilityDetails.getFacilityCategory() == null
                ? ""
                : existingFacilityDetails.getFacilityCategory().trim().toUpperCase(Locale.ROOT);
        boolean isAnganwadi = CATEGORY_ANGANWADI.equals(normalizedCategory);
        String username;
        if (isAnganwadi) {
            username = existingFacilityDetails.getFacilityPocUsername() != null && !existingFacilityDetails.getFacilityPocUsername().trim().isBlank()
                    ? existingFacilityDetails.getFacilityPocUsername().trim() : "";
        } else {
            username = existingFacilityDetails.getHfrId() != null && !existingFacilityDetails.getHfrId().trim().isBlank()
                    ? existingFacilityDetails.getHfrId().trim()
                    : existingFacilityDetails.getNinId();
        }

        if (username == null || username.isBlank()) {
            log.info("Skipping POC user deactivation for facility {}: no resolvable HRMS username",
                    existingFacilityDetails.getFacilityId());
            return;
        }

        try {
            Employee employee = hrmsUtils.getUserByUsername(request, username);
            if (employee == null || employee.getUser() == null) {
                log.info("No HRMS POC user found for username {}, nothing to deactivate", username);
                return;
            }
            deactivatePocEmployee(employee, username, existingFacilityDetails.getFacilityId(), request.getRequestInfo());
        } catch (CustomException e) {
            // getUserByUsername raises EMPLOYEE_NOT_FOUND when no matching user exists
            log.info("No HRMS POC user to deactivate for username {} (facility {}): {}",
                    username, existingFacilityDetails.getFacilityId(), e.getMessage());
        } catch (Exception e) {
            log.error("Error deactivating HRMS POC user {} for facility {}: {}",
                    username, existingFacilityDetails.getFacilityId(), e.getMessage(), e);
        }
    }

    /** Deactivates a PoC employee in HRMS, unless it is already inactive. */
    private void deactivatePocEmployee(Employee employee, String username, String facilityId, RequestInfo requestInfo) {
        boolean employeeInactive = Boolean.FALSE.equals(employee.getIsActive());
        boolean userInactive = employee.getUser() == null
                || employee.getUser().getActive() == null || !employee.getUser().getActive();
        if (employeeInactive && userInactive) {
            log.info("HRMS POC user {} is already inactive for facility {}, skipping deactivation",
                    sanitizeForLog(username), sanitizeForLog(facilityId));
            return;
        }

        employee.getUser().setActive(false);
        employee.setIsActive(false);
        employee.setEmployeeStatus("INACTIVE");
        employee.setReActivateEmployee(false);

        EmployeeRequest employeeRequest = EmployeeRequest.builder()
                .requestInfo(requestInfo)
                .employees(List.of(employee))
                .build();
        List<Employee> updatedEmployees = hrmsUtils.updateHRMSUser(employeeRequest);
        if (updatedEmployees != null && !updatedEmployees.isEmpty()) {
            log.info("Deactivated HRMS POC user {} for facility {}", sanitizeForLog(username), sanitizeForLog(facilityId));
        } else {
            log.warn("Failed to deactivate HRMS POC user {} for facility {}", sanitizeForLog(username), sanitizeForLog(facilityId));
        }
    }

    /**
     * Renames a mismatched HRMS POC employee (found via boundary code) to {@code newCode}, then
     * syncs the facility table's corresponding identifier column to the same value via a dedicated
     * update-facility push (carrying the rest of the facility's current fields forward unchanged so
     * the blanket persister UPDATE doesn't null out unrelated columns), and finally patches the
     * Kibana index's {@code code} field.
     */
    private void renamePocEmployeeAndSyncFacility(Employee matchedEmployee, String newCode, Facility facility,
            String tenantId, RequestInfo requestInfo, boolean isAnganwadi, boolean updatingHfr) {
        log.info("POC identifier mismatch for facility {} (HRMS user code={}, expected={}); renaming HRMS user and syncing facility",
                sanitizeForLog(facility.getFacilityId()), sanitizeForLog(matchedEmployee.getCode()), sanitizeForLog(newCode));

        hrmsUtils.updateHrmsUsername(requestInfo, matchedEmployee.getUuid(), newCode, tenantId);
        // Keep the in-memory Employee consistent with the rename so any subsequent HRMS _update
        // call using this same object (e.g. activatePocUser) doesn't push the
        // stale code back via delete+insert and undo the rename.
        matchedEmployee.setCode(newCode);

        FacilityUpdateRequestFacilityUpdate updatePayload = FacilityUpdateRequestFacilityUpdate.builder()
                .tenantId(facility.getTenantId())
                .facilityId(facility.getFacilityId())
                .facilityName(facility.getFacilityName())
                .facilityType(facility.getFacilityType())
                .facilitySubtype(facility.getFacilitySubtype())
                .address(facility.getAddress())
                // The sync has copied the PoC fields (phone in plain text) into the details as
                // working values; they belong in the row's own columns, not in facility_details.
                .facilityDetails(FacilityUpdateMerger.withoutPocFields(facility.getFacilityDetails()))
                .additionalDetails(facility.getAdditionalDetails())
                .isOnmReady(facility.getIsOnmReady())
                .pocName(facility.getFacilityPocName())
                .pocContact(facility.getFacilityPocPhone())
                .pocEmail(facility.getFacilityPocEmail())
                .facilityPocUsername(facility.getFacilityPocUsername())
                .hfrId(facility.getHfrId())
                .ninId(facility.getNinId())
                .userId(facility.getUserId())
                .status(facility.getFacilityStatus())
                .isActive(facility.getIsActive())
                .build();

        if (isAnganwadi) {
            updatePayload.setFacilityPocUsername(newCode);
            facility.setFacilityPocUsername(newCode);
        } else if (updatingHfr) {
            updatePayload.setHfrId(newCode);
            facility.setHfrId(newCode);
        } else {
            updatePayload.setNinId(newCode);
            facility.setNinId(newCode);
        }

        facilityRepository.pushUpdateFacility(FacilityUpdateRequest.builder()
                .requestInfo(requestInfo)
                .facilityUpdate(updatePayload)
                .build());

        FacilityKibanaIndex patch = facilityKibanaMapper.toKibanaIndexPatchCode(facility, newCode, requestInfo);
        if (patch != null) {
            facilityRepository.pushToKibana(patch);
        }
    }

    /**
     * Writes a facility's AMC snapshot onto the health facility index, and nowhere else.
     *
     * <p>Called by amc-scheduler-service, which owns this data. Deliberately index-only: it does not
     * touch the facility table and does not go through the indexer Kafka topic, so no AMC field is
     * ever persisted in {@code additional_details}. Authorization matches the facility edit APIs
     * (FACILITY_ADMIN or SYSTEM_USER).
     */
    public FacilityAmcIndexUpdateResponse updateAmcIndexFields(FacilityAmcIndexUpdateRequest request) {
        if (request == null || request.getRequestInfo() == null) {
            throw new IllegalArgumentException("RequestInfo is required");
        }
        if (request.getFacilityId() == null || request.getFacilityId().isBlank()) {
            throw new IllegalArgumentException("facilityId is required");
        }
        validateFacilityEditAuthorization(request.getRequestInfo());

        int updated = facilityKibanaMapper.updateAmcFieldsByFacilityId(
                request.getFacilityId(), request.getTenantId(), request.getAmcFields());
        return FacilityAmcIndexUpdateResponse.builder()
                .facilityId(request.getFacilityId())
                .updated(Math.max(updated, 0))
                .build();
    }

    private void validateFacilityEditAuthorization(RequestInfo requestInfo) {
        var userInfo = requestInfo != null ? requestInfo.getUserInfo() : null;
        if (userInfo == null || userInfo.getRoles() == null) {
            throw new IllegalArgumentException("Only FACILITY_ADMIN or SYSTEM_USER roles can edit facilities");
        }

        boolean isFacilityAdmin = userInfo.getRoles().stream()
                .anyMatch(role -> FACILITY_ADMIN.equalsIgnoreCase(role.getCode()));
        boolean isSystemUser = userInfo.getRoles().stream()
                .anyMatch(role -> SYSTEM_USER.equalsIgnoreCase(role.getCode()));
        if (!isFacilityAdmin && !isSystemUser) {
            throw new IllegalArgumentException("Only FACILITY_ADMIN or SYSTEM_USER roles can edit facilities");
        }
    }

    /** The vendor organisations mapped to a facility. Facility Admin only, like editing it. */
    public FacilityVendorMappingResponse searchVendorOrganisations(FacilityVendorMappingRequest request) {
        validateFacilityEditAuthorization(request.getRequestInfo());
        Facility facility = facilityForVendorMapping(request);
        return FacilityVendorMappingResponse.builder()
                .facilityId(facility.getFacilityId())
                .organisations(vendorOrganisationService.mappedOrganisations(
                        facility.getBoundaryCode(), request.getTenantId(), request.getRequestInfo()))
                .build();
    }

    /**
     * Sets a facility's vendor organisations to exactly {@code organisationCodes}: missing ones are
     * mapped, unlisted ones unmapped. All in HRMS; the facility row is not touched.
     */
    public FacilityVendorMappingResponse updateVendorOrganisations(FacilityVendorMappingRequest request) {
        validateFacilityEditAuthorization(request.getRequestInfo());
        if (request.getOrganisationCodes() == null) {
            throw new CustomException("INVALID_REQUEST",
                    "organisationCodes is required; send an empty list to unmap every organisation");
        }
        Facility facility = facilityForVendorMapping(request);
        return FacilityVendorMappingResponse.builder()
                .facilityId(facility.getFacilityId())
                .organisations(vendorOrganisationService.setMappedOrganisations(facility.getBoundaryCode(),
                        request.getOrganisationCodes(), request.getTenantId(), request.getRequestInfo()))
                .build();
    }

    private Facility facilityForVendorMapping(FacilityVendorMappingRequest request) {
        Facility facility = getFacilityFromDb(request.getFacilityId(), request.getTenantId());
        if (facility == null) {
            throw new CustomException("FACILITY_NOT_FOUND", "No facility " + request.getFacilityId()
                    + " in tenant " + request.getTenantId());
        }
        if (facility.getBoundaryCode() == null || facility.getBoundaryCode().isBlank()) {
            throw new CustomException("FACILITY_BOUNDARY_MISSING",
                    "Facility " + request.getFacilityId() + " has no boundary code to map vendors to");
        }
        return facility;
    }

    /**
     * Writes one facility's mapped vendor - the row and the Kibana document - and nothing else.
     *
     * <p>The narrow counterpart to {@link #updateFacility}, for callers that hold only the vendor
     * mapping. Routing a mapping through the full update meant searching the facility, echoing
     * every one of its fields back, and running the ONM-ready branching with its POC user creation
     * and password resets; a jurisdiction being added to a vendor has no business doing any of
     * that. Cheaper too: the caller passes the boundary code it already holds, so the search that
     * used to precede every update disappears.
     *
     * <p>A blank name and username together are a deliberate unmapping, which is why they are not
     * rejected as missing.
     */
    public FacilityMappedVendorUpdateResponse updateMappedVendor(FacilityMappedVendorUpdateRequest request) {
        if (request == null || request.getRequestInfo() == null) {
            throw new IllegalArgumentException("RequestInfo is required");
        }
        boolean hasFacilityId = request.getFacilityId() != null && !request.getFacilityId().isBlank();
        boolean hasBoundaryCode = request.getBoundaryCode() != null && !request.getBoundaryCode().isBlank();
        if (!hasFacilityId && !hasBoundaryCode) {
            throw new IllegalArgumentException("One of facilityId or boundaryCode must be provided");
        }
        validateFacilityEditAuthorization(request.getRequestInfo());

        if (request.getTenantId() == null || request.getTenantId().isBlank()) {
            throw new IllegalArgumentException("tenantId is required");
        }
        String tenantId = request.getTenantId().trim();

        Facility facility = hasFacilityId
                ? getFacilityFromDb(request.getFacilityId().trim(), tenantId)
                : getFacilityByBoundaryCode(request.getBoundaryCode().trim(), tenantId);
        if (facility == null) {
            log.warn("No facility found for mapped-vendor update (facilityId={}, boundaryCode={}, tenantId={})",
                    sanitizeForLog(request.getFacilityId()), sanitizeForLog(request.getBoundaryCode()),
                    sanitizeForLog(tenantId));
            throw new IllegalArgumentException("No facility found for the given facilityId or boundaryCode");
        }

        FacilityMappedVendorHelper.hydrateFromAdditionalDetails(facility);
        String vendorName = trimToNull(request.getMappedVendorName());
        String vendorUserName = trimToNull(request.getMappedVendorUserName());

        FacilityMappedVendorUpdateResponse response = FacilityMappedVendorUpdateResponse.builder()
                .facilityId(facility.getFacilityId())
                .boundaryCode(facility.getBoundaryCode())
                .mappedVendorName(vendorName)
                .mappedVendorUserName(vendorUserName)
                .build();

        // Nothing to do when the facility already carries exactly this vendor. Worth the check: the
        // index document is replaced wholesale on every push, so a redundant write is not free - it
        // races the other writer of that document, and a vendor holding many facilities would
        // otherwise re-push every one of them on each edit.
        if (Objects.equals(vendorName, facility.getMappedVendorName())
                && Objects.equals(vendorUserName, facility.getMappedVendorUserName())) {
            response.setUnchanged(true);
            log.info("Mapped vendor already up to date on facility {} (userName={}); nothing written",
                    sanitizeForLog(facility.getFacilityId()), sanitizeForLog(vendorUserName));
            return response;
        }

        facility.setMappedVendorName(vendorName);
        facility.setMappedVendorUserName(vendorUserName);
        FacilityMappedVendorHelper.syncToAdditionalDetails(facility);
        persistMappedVendorOnRow(facility);

        // Only a facility that is actually indexed has a document to keep in step; pushing for one
        // that is not would create the document its own update path deletes.
        if (Boolean.TRUE.equals(facility.getIsOnmReady())) {
            FacilityKibanaIndex kibanaIndex =
                    facilityKibanaMapper.toKibanaIndexForFacilityUpdate(facility, request.getRequestInfo(), true);
            if (kibanaIndex != null) {
                facilityRepository.pushToKibana(kibanaIndex);
            } else {
                response.setIndexSkipped(true);
            }
        } else {
            response.setIndexSkipped(true);
        }

        response.setUpdated(true);
        log.info("Mapped vendor written on facility {} (name={}, userName={}, indexSkipped={})",
                sanitizeForLog(facility.getFacilityId()), sanitizeForLog(vendorName),
                sanitizeForLog(vendorUserName), response.isIndexSkipped());
        return response;
    }

    /** The facility on a boundary code, or null. Mirrors {@link #getFacilityFromDb}. */
    private Facility getFacilityByBoundaryCode(String boundaryCode, String tenantId) {
        String sql = "SELECT fac.*, "
                + " (SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r "
                + "   WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive "
                + " FROM facility fac WHERE fac.boundary_code = ? AND fac.tenant_id = ?";
        try {
            return jdbcTemplate.queryForObject(
                    sql, new Object[]{boundaryCode, tenantId}, facilityRowMapper.rowMapper);
        } catch (EmptyResultDataAccessException e) {
            return null;
        } catch (IncorrectResultSizeDataAccessException e) {
            // More than one facility on a boundary code is a data problem, not something to resolve
            // by silently picking one and writing a vendor onto it.
            log.error("Boundary code {} maps to {} facilities in tenant {}; refusing to guess",
                    sanitizeForLog(boundaryCode), e.getActualSize(), sanitizeForLog(tenantId));
            throw new IllegalArgumentException(
                    "Boundary code " + boundaryCode + " maps to more than one facility");
        }
    }

    /** Trimmed, or null when null/blank - a blank vendor is an unmapping, not an empty string. */
    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Facility getFacilityFromDb(String facilityId, String tenantId) {
        String fetchFullFacilitySql = "SELECT fac.*, " +
                " (SELECT EXISTS(SELECT 1 FROM facility_rms_inactive_incident r WHERE r.facilityid = fac.id AND r.tenantid = fac.tenant_id)) AS rms_inactive " +
                " FROM facility fac WHERE fac.id = ? AND fac.tenant_id = ?";
        try {
            return jdbcTemplate.queryForObject(fetchFullFacilitySql, new Object[]{facilityId, tenantId}, facilityRowMapper.rowMapper);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    /**
     * Backfills missing boundary entities and SELCO Facility boundary-relationships for facilities that
     * were persisted when relationship create failed (e.g. varchar length on code/parent).
     */
    public FacilityBoundaryBackfillResponse backfillMissingFacilityBoundaryRelationships(
            FacilityBoundaryBackfillRequest request
    ) {
        if (!configs.isFacilityBoundaryBackfillEnabled()) {
            throw new IllegalArgumentException(
                    "Facility boundary backfill is disabled. Set facility.boundary.backfill.enabled=true to run."
            );
        }
//        validateSystemUserAuthorization(request.getRequestInfo());

        String hierarchyType = configs.getBoundaryHierarchyType();

        List<FacilityBoundaryBackfillRow> rows = loadFacilitiesMissingBoundaryRelationship(hierarchyType);
        log.info("Boundary backfill: boundaryTenantId={}, hierarchyType={}, scanned={}",
                BOUNDARY_TENANT_ID, hierarchyType, rows.size());

        FacilityBoundaryBackfillResponse response = FacilityBoundaryBackfillResponse.builder()
                .scanned(rows.size())
                .errors(new ArrayList<>())
                .build();

        if (rows.isEmpty()) {
            return response;
        }

        List<FacilityBoundaryBackfillRow> validRows = new ArrayList<>();
        for (FacilityBoundaryBackfillRow row : rows) {
            String parent = deriveParentBlockBoundaryCode(row.boundaryCode(), row.facilityId());
            if (parent == null || parent.isBlank()) {
                response.setSkippedInvalid(response.getSkippedInvalid() + 1);
                response.getErrors().add(FacilityBoundaryBackfillErrorItem.builder()
                        .facilityId(row.facilityId())
                        .tenantId(row.tenantId())
                        .boundaryCode(row.boundaryCode())
                        .message("boundary_code does not match expected pattern {blockCode}_" + row.facilityId())
                        .build());
                continue;
            }
            validRows.add(row);
        }

        List<FacilityBoundaryBackfillRow> toBackfill = new ArrayList<>(validRows);
        response.setMissing(toBackfill.size());

        for (FacilityBoundaryBackfillRow row : toBackfill) {
            String parent = deriveParentBlockBoundaryCode(row.boundaryCode(), row.facilityId());
            try {
                ensureFacilityBoundaryExists(row.boundaryCode(), parent, BOUNDARY_TENANT_ID, request.getRequestInfo());
                response.setCreated(response.getCreated() + 1);
            } catch (Exception e) {
                response.setFailed(response.getFailed() + 1);
                String message = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                log.error("Boundary backfill failed for facility {}: {}", row.facilityId(), message, e);
                response.getErrors().add(FacilityBoundaryBackfillErrorItem.builder()
                        .facilityId(row.facilityId())
                        .tenantId(row.tenantId())
                        .boundaryCode(row.boundaryCode())
                        .message(message)
                        .build());
            }
        }

        log.info("Boundary backfill complete: created={}, failed={}, skippedInvalid={}",
                response.getCreated(), response.getFailed(), response.getSkippedInvalid());
        return response;
    }

    /**
     * Loads only facilities whose {@code boundary_code} has no matching row in {@code boundary_relationship}
     * for the given hierarchy (typically SELCO). Requires facility and boundary-service tables in the same DB.
     */
    private List<FacilityBoundaryBackfillRow> loadFacilitiesMissingBoundaryRelationship(String hierarchyType) {
        String sql =
                "SELECT f.id, f.tenant_id, f.boundary_code FROM facility f " +
                "WHERE f.boundary_code IS NOT NULL " +
                "AND f.is_active IS NOT FALSE " +
                "AND NOT EXISTS ( " +
                "  SELECT 1 FROM boundary_relationship br " +
                "  WHERE br.tenantid = ? " +
                "    AND br.code = f.boundary_code " +
                "    AND br.hierarchytype = ? " +
                ") ORDER BY f.id DESC";
        List<Object> params = List.of(BOUNDARY_TENANT_ID, hierarchyType);
        return jdbcTemplate.query(
                sql,
                params.toArray(),
                (rs, rowNum) -> new FacilityBoundaryBackfillRow(
                        rs.getString("id"),
                        rs.getString("tenant_id"),
                        rs.getString("boundary_code")
                )
        );
    }

    private String deriveParentBlockBoundaryCode(String boundaryCode, String facilityId) {
        if (boundaryCode == null || facilityId == null) {
            return null;
        }
        String suffix = "_" + facilityId;
        if (!boundaryCode.endsWith(suffix)) {
            return null;
        }
        return boundaryCode.substring(0, boundaryCode.length() - suffix.length());
    }

    private void validateSystemUserAuthorization(RequestInfo requestInfo) {
        var userInfo = requestInfo != null ? requestInfo.getUserInfo() : null;
        if (userInfo == null || userInfo.getRoles() == null) {
            throw new IllegalArgumentException("Only SYSTEM_USER role can run facility boundary backfill");
        }
        boolean isSystemUser = userInfo.getRoles().stream()
                .anyMatch(role -> SYSTEM_USER.equalsIgnoreCase(role.getCode()));
        if (!isSystemUser) {
            throw new IllegalArgumentException("Only SYSTEM_USER role can run facility boundary backfill");
        }
    }

    private record FacilityBoundaryBackfillRow(String facilityId, String tenantId, String boundaryCode) {}

    private void ensureFacilityBoundaryExists(String facilityBoundaryCode, String parentBlockBoundaryCode, String tenantId, RequestInfo requestInfo) {
        boolean boundaryExists = false;
        try {
            boundaryValidator.validateBoundaries(Set.of(facilityBoundaryCode), tenantId, requestInfo);
            boundaryExists = true;
        } catch (Exception exception) {
            log.info("Facility boundary code {} not found, creating it under parent {}", facilityBoundaryCode, parentBlockBoundaryCode);
        }

        if (!boundaryExists) {
            BoundaryCreateRequest boundaryCreateRequest = BoundaryCreateRequest.builder()
                    .requestInfo(requestInfo)
                    .boundary(List.of(
                            Boundary.builder()
                                    .tenantId(tenantId)
                                    .code(facilityBoundaryCode)
                                    .build()
                    ))
                    .build();
            boundaryService.createBoundaries(boundaryCreateRequest);
        }

        BoundaryRelationshipRequest boundaryRelationshipRequest = BoundaryRelationshipRequest.builder()
                .requestInfo(requestInfo)
                .boundaryRelationship(
                        BoundaryRelation.builder()
                                .tenantId(tenantId)
                                .boundaryType("Facility")
                                .code(facilityBoundaryCode)
                                .parent(parentBlockBoundaryCode)
                                .hierarchyType("SELCO")
                                .build()
                )
                .build();
        try {
            boundaryService.createBoundaryRelationship(boundaryRelationshipRequest);
        } catch (Exception e) {
            String errMsg = e.getMessage() != null ? e.getMessage() : "";
            if (errMsg.contains("DUPLICATE_RECORD")) {
                log.info("Boundary relationship already exists for code {}. Skipping create.", facilityBoundaryCode);
                return;
            }
            throw e;
        }
    }

    /**
     * Removes the facility's boundary node when it is deactivated and recreates it when it is
     * reactivated, so inactive facilities don't show up in boundary-tree based pickers (#3365).
     * Does nothing when the active status doesn't change.
     */
    void syncFacilityBoundaryWithActiveStatus(Facility existingFacility, Boolean requestedIsActive,
                                              String tenantId, RequestInfo requestInfo) {
        boolean wasActive = !Boolean.FALSE.equals(existingFacility.getIsActive());
        boolean isActive = !Boolean.FALSE.equals(requestedIsActive);
        String boundaryCode = existingFacility.getBoundaryCode();
        if (wasActive == isActive || boundaryCode == null || boundaryCode.isBlank()) {
            return;
        }

        if (!isActive) {
            log.info("Facility {} deactivated; removing boundary {}", sanitizeForLog(existingFacility.getFacilityId()), boundaryCode);
            removeFacilityBoundary(boundaryCode, tenantId, requestInfo);
            return;
        }

        String parentBlock = deriveParentBlockBoundaryCode(boundaryCode, existingFacility.getFacilityId());
        if (parentBlock == null || parentBlock.isBlank()) {
            log.warn("Facility {} reactivated but boundary code {} has no block prefix; boundary not recreated",
                    sanitizeForLog(existingFacility.getFacilityId()), boundaryCode);
            return;
        }
        log.info("Facility {} reactivated; recreating boundary {}", sanitizeForLog(existingFacility.getFacilityId()), boundaryCode);
        ensureFacilityBoundaryExists(boundaryCode, parentBlock, tenantId, requestInfo);
    }

    /**
     * Deletes the Facility boundary-relationship. boundary-service also deletes the boundary entity
     * once no relationship is left, and treats a missing relationship as already deleted.
     */
    private void removeFacilityBoundary(String facilityBoundaryCode, String tenantId, RequestInfo requestInfo) {
        BoundaryRelationshipRequest deleteRelationshipRequest = BoundaryRelationshipRequest.builder()
                .requestInfo(requestInfo)
                .boundaryRelationship(
                        BoundaryRelation.builder()
                                .tenantId(tenantId)
                                .hierarchyType("SELCO")
                                .boundaryType("Facility")
                                .code(facilityBoundaryCode)
                                .build()
                )
                .build();
        boundaryService.deleteBoundaryRelationship(deleteRelationshipRequest);
    }

    private void cleanupOldFacilityBoundaryIfUnused(String oldFacilityBoundaryCode, String tenantId, RequestInfo requestInfo) {
        try {
            if (oldFacilityBoundaryCode == null || oldFacilityBoundaryCode.isBlank()) {
                return;
            }
            Integer usageCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM facility WHERE tenant_id = ? AND boundary_code = ?",
                    Integer.class,
                    tenantId,
                    oldFacilityBoundaryCode
            );
            if (usageCount != null && usageCount > 0) {
                log.info("Skipping old facility boundary cleanup for code {} because {} facilities still reference it",
                        oldFacilityBoundaryCode, usageCount);
                return;
            }

            log.info("No facilities reference old boundary code {}. Deleting relationship and boundary entity", oldFacilityBoundaryCode);
            BoundaryRelationshipRequest deleteRelationshipRequest = BoundaryRelationshipRequest.builder()
                    .requestInfo(requestInfo)
                    .boundaryRelationship(
                            BoundaryRelation.builder()
                                    .tenantId(tenantId)
                                    .hierarchyType("SELCO")
                                    .boundaryType("Facility")
                                    .code(oldFacilityBoundaryCode)
                                    .build()
                    )
                    .build();
            boundaryService.deleteBoundaryRelationship(deleteRelationshipRequest);

            BoundaryCreateRequest deleteBoundaryRequest = BoundaryCreateRequest.builder()
                    .requestInfo(requestInfo)
                    .boundary(List.of(
                            Boundary.builder()
                                    .tenantId(tenantId)
                                    .code(oldFacilityBoundaryCode)
                                    .build()
                    ))
                    .build();
            boundaryService.deleteBoundaries(deleteBoundaryRequest);
        } catch (Exception e) {
            log.info("Skipping old boundary cleanup for code {} due to exception: {}", oldFacilityBoundaryCode, e.getMessage(), e);
        }
    }

    /**
     * Notifies im-services to set {@code eg_incident_v2.boundarycode} for all incidents with the given facility id.
     */
    private void syncImIncidentBoundaryCodesForFacility(String tenantId, String facilityId, String newBoundaryCode,
                                                        String newBlockBoundaryCode, RequestInfo requestInfo) {
        String host = configs.getImServicesHost();
        String path = configs.getImIncidentBoundaryByFacilityUpdatePath();
        if (host == null || host.isBlank()) {
            log.warn("egov.im.services.host is not configured; skipping IM incident boundary sync for facility {}", facilityId);
            return;
        }
        if (path == null || path.isBlank()) {
            log.warn("egov.im.services.incident.boundary-by-facility.path is blank; skipping IM incident boundary sync for facility {}", facilityId);
            return;
        }

        String url = UriComponentsBuilder.fromUriString(host.trim()).path(path).toUriString();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("RequestInfo", requestInfo);
        payload.put("tenant_id", tenantId);
        payload.put("facility_id", facilityId);
        payload.put("new_boundary_code", newBoundaryCode);
        payload.put("new_block_code", deriveBlockFromBoundaryCode(newBlockBoundaryCode));

        try {
            restTemplate.postForObject(url, payload, Map.class);
            log.info("IM incident boundary sync completed for facilityId={}, tenantId={}", facilityId, tenantId);
        } catch (Exception e) {
            log.error("IM incident boundary sync failed for facilityId={}: {}", facilityId, e.getMessage(), e);
            throw new CustomException(
                    "INCIDENT_BOUNDARY_SYNC_FAILED",
                    "Facility boundary was updated but incident boundary sync to im-services failed: " + e.getMessage()
            );
        }
    }

    private String deriveBlockFromBoundaryCode(String newBlockBoundaryCode) {
        if (newBlockBoundaryCode == null || newBlockBoundaryCode.isBlank()) {
            return newBlockBoundaryCode;
        }
        String[] segments = newBlockBoundaryCode.split("_");
        return segments[segments.length - 1];
    }

    /**
     * Sort for bulk search, always ending in a unique tiebreaker.
     *
     * <p>{@code created_at} / {@code updated_at} are not unique — facilities loaded in the same
     * import share a timestamp, and rows with a null timestamp all land together under
     * {@code NULLS LAST}. Postgres may return tied rows in any order, and it need not be the same
     * order across the separate queries a LIMIT/OFFSET walk issues. A caller paging through the
     * whole table would then see some facilities twice and miss others entirely, with nothing in
     * the response to indicate it happened.
     *
     * <p>Appending {@code fac.id} makes the total order deterministic, so every row is returned
     * exactly once across a full scan.
     */
    private String buildBulkSearchOrderBy(FacilityBulkSearchCriteria criteria) {
        String sortBy = criteria.getSortBy() != null ? criteria.getSortBy().trim().toLowerCase() : "updated_at";
        String column = ("created_at".equals(sortBy) || "createdat".equals(sortBy)) ? "fac.created_at" : "fac.updated_at";
        boolean asc = "asc".equalsIgnoreCase(criteria.getSortOrder());
        return " ORDER BY " + column + (asc ? " ASC " : " DESC ") + " NULLS LAST, fac.id ASC ";
    }

}

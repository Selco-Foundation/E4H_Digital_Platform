package org.egov.activity.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.Boundary;
import org.egov.activity.web.models.filter.BoundaryOption;
import org.egov.activity.web.models.filter.FilterOptionRow;
import org.egov.activity.web.models.filter.FilterOptionsResponse;
import org.egov.activity.web.models.filter.ProjectOption;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Pattern;

/**
 * Values of the mobile Filter sheet (Project, Asset/system type, District, Block), limited to the
 * caller's assigned installations.
 *
 * <p>One SQL query over exactly the rows /_search returns to the caller (same filters and
 * assignment scope; a statuses filter is dropped) gives the distinct installation plans, facility
 * boundaries and system types. Then:
 * <ul>
 *   <li>projects: the plans' projects from field-planner, with their names;</li>
 *   <li>districts and blocks: each facility boundary is mapped to its block and district with the
 *       boundary-service tree, then named through localization (Boundary_&lt;code&gt;);</li>
 *   <li>systemTypes: the codes as stored, which the app localizes itself.</li>
 * </ul>
 * Field-planner or localization being down degrades the answer (no projects, codes as names)
 * instead of failing it.
 */
@Service
@Slf4j
public class ActivityFilterOptionsService {

    static final String DEFAULT_LOCALE = "en_IN";
    private static final Pattern LOCALE_PATTERN = Pattern.compile("^[a-z]{2,3}_[A-Z]{2}$");
    private static final Comparator<String> BY_NAME = String.CASE_INSENSITIVE_ORDER;

    private final ActivityFacilityRepository activityFacilityRepository;
    private final ActivityValidator activityValidator;
    private final ActivityService activityService;
    private final BoundaryUtil boundaryUtil;
    private final BoundaryLocalizationUtil boundaryLocalizationUtil;

    public ActivityFilterOptionsService(ActivityFacilityRepository activityFacilityRepository,
                                        ActivityValidator activityValidator,
                                        ActivityService activityService,
                                        BoundaryUtil boundaryUtil,
                                        BoundaryLocalizationUtil boundaryLocalizationUtil) {
        this.activityFacilityRepository = activityFacilityRepository;
        this.activityValidator = activityValidator;
        this.activityService = activityService;
        this.boundaryUtil = boundaryUtil;
        this.boundaryLocalizationUtil = boundaryLocalizationUtil;
    }

    public FilterOptionsResponse getFilterOptions(ActivityFacilitySearchRequest request, String urlTenantId, String locale) {
        String effectiveLocale = validateLocale(locale);
        ActivityFacilitySearchRequest scoped = ActivitySummaryService.validateAndNormalise(request, urlTenantId);
        RequestInfo requestInfo = scoped.getRequestInfo();
        String tenantId = scoped.getCriteria().getTenantId();
        activityService.applyProjectFilter(scoped, tenantId);

        List<FilterOptionRow> rows = activityFacilityRepository.getActivityFacilityFilterOptions(scoped);
        log.debug("Filter options: {} distinct (plan, boundary, system type) rows", rows.size());

        Set<String> fieldPlanIds = new HashSet<>();
        Set<String> boundaryCodes = new HashSet<>();
        Set<String> systemTypes = new TreeSet<>(BY_NAME);
        for (FilterOptionRow row : rows) {
            if (StringUtils.isNotBlank(row.fieldPlanId())) {
                fieldPlanIds.add(row.fieldPlanId());
            }
            if (StringUtils.isNotBlank(row.boundaryCode())) {
                boundaryCodes.add(row.boundaryCode().trim());
            }
            if (StringUtils.isNotBlank(row.systemType())) {
                systemTypes.add(row.systemType().trim());
            }
        }

        BoundaryCodes resolved = boundaryCodes.isEmpty() ? new BoundaryCodes(Map.of(), Map.of())
                : resolveBoundaries(boundaryCodes, boundaryUtil.getBoundaryByCode());
        Set<String> codesToLocalize = new HashSet<>(resolved.districts().keySet());
        codesToLocalize.addAll(resolved.blockDistricts().keySet());
        Map<String, String> names = codesToLocalize.isEmpty() ? Map.of()
                : boundaryLocalizationUtil.localizeBoundaryCodes(codesToLocalize, requestInfo, effectiveLocale);

        return FilterOptionsResponse.builder()
                .projects(projects(requestInfo, fieldPlanIds, tenantId))
                .systemTypes(new ArrayList<>(systemTypes))
                .districts(districtOptions(resolved, names))
                .blocks(blockOptions(resolved, names))
                .build();
    }

    /** Districts (code -> code) and blocks (block code -> district code) behind the facility boundaries. */
    record BoundaryCodes(Map<String, String> districts, Map<String, String> blockDistricts) {
    }

    /**
     * Maps each facility boundary code to its block and district. A facility's boundary_code is its
     * own leaf under the block (India_Karnataka_Tumkur_Kunigal_FAC/2026/16548), so the block is the
     * longest prefix, cut at an underscore, that is a known block code. A code that is itself a
     * block or a district matches directly; a code with no known block or district is skipped.
     */
    static BoundaryCodes resolveBoundaries(Collection<String> facilityBoundaryCodes, Map<String, Boundary> blocks) {
        Set<String> knownDistricts = new HashSet<>();
        for (Boundary boundary : blocks.values()) {
            if (boundary != null && StringUtils.isNotBlank(boundary.getDistrict())) {
                knownDistricts.add(boundary.getDistrict());
            }
        }

        Map<String, String> districts = new HashMap<>();
        Map<String, String> blockDistricts = new HashMap<>();
        for (String code : facilityBoundaryCodes) {
            String candidate = code;
            while (candidate != null) {
                Boundary block = blocks.get(candidate);
                if (block != null && StringUtils.isNotBlank(block.getDistrict())) {
                    blockDistricts.put(candidate, block.getDistrict());
                    districts.put(block.getDistrict(), block.getDistrict());
                    break;
                }
                if (knownDistricts.contains(candidate)) {
                    districts.put(candidate, candidate);
                    break;
                }
                int cut = candidate.lastIndexOf('_');
                candidate = cut > 0 ? candidate.substring(0, cut) : null;
            }
            if (candidate == null) {
                log.debug("Filter options: no block or district found for boundary code {}", code);
            }
        }
        return new BoundaryCodes(districts, blockDistricts);
    }

    static List<BoundaryOption> districtOptions(BoundaryCodes resolved, Map<String, String> names) {
        List<BoundaryOption> options = new ArrayList<>();
        for (String code : resolved.districts().keySet()) {
            options.add(BoundaryOption.builder().code(code).name(nameOrCode(names, code)).build());
        }
        options.sort(Comparator.comparing(BoundaryOption::getName, BY_NAME).thenComparing(BoundaryOption::getCode));
        return options;
    }

    static List<BoundaryOption> blockOptions(BoundaryCodes resolved, Map<String, String> names) {
        List<BoundaryOption> options = new ArrayList<>();
        resolved.blockDistricts().forEach((code, districtCode) -> options.add(BoundaryOption.builder()
                .code(code).name(nameOrCode(names, code)).districtCode(districtCode).build()));
        options.sort(Comparator.comparing(BoundaryOption::getName, BY_NAME).thenComparing(BoundaryOption::getCode));
        return options;
    }

    /** Empty rather than an error when field-planner cannot be reached: the other categories still work. */
    private List<ProjectOption> projects(RequestInfo requestInfo, Set<String> fieldPlanIds, String tenantId) {
        if (fieldPlanIds.isEmpty()) {
            return new ArrayList<>();
        }
        Map<String, String> namesByProjectId;
        try {
            namesByProjectId = activityValidator.getProjectNamesByFieldPlanIds(requestInfo, fieldPlanIds, tenantId);
        } catch (Exception e) {
            log.warn("Filter options: could not resolve the projects of {} installation plans, projects left empty: {}",
                    fieldPlanIds.size(), e.getMessage());
            return new ArrayList<>();
        }
        return projectOptions(namesByProjectId);
    }

    static List<ProjectOption> projectOptions(Map<String, String> namesByProjectId) {
        List<ProjectOption> options = new ArrayList<>();
        namesByProjectId.forEach((id, name) -> options.add(ProjectOption.builder()
                .id(id).name(StringUtils.isNotBlank(name) ? name : id).build()));
        options.sort(Comparator.comparing(ProjectOption::getName, BY_NAME).thenComparing(ProjectOption::getId));
        return options;
    }

    private static String nameOrCode(Map<String, String> names, String code) {
        String name = names.get(code);
        return StringUtils.isNotBlank(name) ? name : code;
    }

    static String validateLocale(String locale) {
        if (StringUtils.isBlank(locale)) {
            return DEFAULT_LOCALE;
        }
        String trimmed = locale.trim();
        if (!LOCALE_PATTERN.matcher(trimmed).matches()) {
            throw new CustomException("INVALID_LOCALE", "locale must look like en_IN, hi_IN or kn_IN");
        }
        return trimmed;
    }
}

package org.egov.im.service;

import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.egov.im.web.models.workflow.ProcessInstance;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;

import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import static org.egov.im.util.IMConstants.ACTION_LIMIT_REACHED;
import static org.egov.im.util.IMConstants.MDMS_ACTION_LIMITS_JSONPATH;

/**
 * Caps how many times a repeatable workflow action may be taken on one ticket (#3380, #3381).
 *
 * <p>The limits are MDMS data ({@code Incident.ActionLimits}), one record per limit:
 * {@code actions} are counted together against {@code max}; after the newest action listed in
 * {@code resetOn} the count starts again from 0; {@code businessServices}, when present, narrows the
 * record to those business services. The count is read from the ticket's workflow history, so
 * nothing is stored.
 *
 * <p>An action no active record names has no limit. Enforcement is {@link #check}, called from
 * {@code ServiceRequestValidator.validateUpdate}; {@code WorkflowActionFilterService} uses
 * {@link #evaluate} to hide a capped action and to show "n of max".
 */
@Slf4j
@Service
public class ActionLimitService {

    /** How far an action is through its limit on one ticket. */
    public record Usage(String code, int used, int max) {
        public boolean reached() {
            return used >= max;
        }
    }

    /** The active ActionLimits records in an MDMS response, or an empty list (with a warning) when there are none. */
    public List<Map<String, Object>> limits(Object mdmsData) {
        List<Map<String, Object>> records = Collections.emptyList();
        try {
            if (mdmsData != null) {
                records = JsonPath.read(mdmsData, MDMS_ACTION_LIMITS_JSONPATH);
            }
        } catch (Exception e) {
            log.debug("No ActionLimits in the MDMS response: {}", e.getMessage());
        }
        if (CollectionUtils.isEmpty(records)) {
            log.warn("MDMS Incident.ActionLimits is empty or missing: no workflow action is limited");
            return Collections.emptyList();
        }
        return records.stream().filter(r -> !Boolean.FALSE.equals(r.get("active"))).collect(Collectors.toList());
    }

    /** True when an active record limits {@code action}, in any business service. */
    public boolean isLimited(String action, List<Map<String, Object>> limits) {
        return action != null && limits.stream().anyMatch(r -> strings(r.get("actions")).contains(action));
    }

    /**
     * The usage of {@code action} on a ticket, or empty when no record limits it.
     *
     * @param history the ticket's process instances, in any order
     */
    public Optional<Usage> evaluate(String action, String businessService, List<ProcessInstance> history,
                                    List<Map<String, Object>> limits) {
        if (action == null || CollectionUtils.isEmpty(limits)) {
            return Optional.empty();
        }
        Optional<Map<String, Object>> record = limits.stream()
                .filter(r -> strings(r.get("actions")).contains(action))
                .filter(r -> appliesTo(r, businessService))
                .findFirst();
        if (record.isEmpty()) {
            return Optional.empty();
        }
        Map<String, Object> r = record.get();
        List<String> counted = strings(r.get("actions"));
        List<String> resetOn = strings(r.get("resetOn"));
        int used = 0;
        for (String taken : actionsOldestFirst(history)) {
            if (resetOn.contains(taken)) {
                used = 0;
            } else if (counted.contains(taken)) {
                used++;
            }
        }
        int max = r.get("max") instanceof Number n ? n.intValue() : Integer.MAX_VALUE;
        return Optional.of(new Usage(String.valueOf(r.get("code")), used, max));
    }

    /** Refuses {@code action} when the ticket has already used up its limit. */
    public void check(String action, String businessService, List<ProcessInstance> history,
                      List<Map<String, Object>> limits) {
        evaluate(action, businessService, history, limits).filter(Usage::reached).ifPresent(u -> {
            log.info("Refusing {}: limit {} reached ({} of {})", action, u.code(), u.used(), u.max());
            throw new CustomException(ACTION_LIMIT_REACHED,
                    "This action has already been taken " + u.used() + " of " + u.max() + " allowed times on this ticket.");
        });
    }

    private static boolean appliesTo(Map<String, Object> record, String businessService) {
        List<String> services = strings(record.get("businessServices"));
        return services.isEmpty() || businessService == null || services.contains(businessService);
    }

    private static List<String> actionsOldestFirst(List<ProcessInstance> history) {
        if (CollectionUtils.isEmpty(history)) {
            return Collections.emptyList();
        }
        return history.stream()
                .sorted(Comparator.comparing((ProcessInstance pi) -> pi.getAuditDetails() != null
                        && pi.getAuditDetails().getLastModifiedTime() != null ? pi.getAuditDetails().getLastModifiedTime() : 0L))
                .map(ProcessInstance::getAction)
                .collect(Collectors.toList());
    }

    private static List<String> strings(Object value) {
        if (value instanceof Collection<?> c) {
            return c.stream().map(String::valueOf).collect(Collectors.toList());
        }
        return Collections.emptyList();
    }
}

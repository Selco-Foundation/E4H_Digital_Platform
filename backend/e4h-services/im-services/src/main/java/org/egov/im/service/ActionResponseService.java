package org.egov.im.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.validator.ActionRulesValidator;
import org.egov.im.web.models.Workflow;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.*;

/**
 * Records an action's own fields on the ticket (Q-5, Q-9, Q-11).
 *
 * <p>The client sends the fields in {@code workflow.additionalDetail}; {@code ActionRulesValidator}
 * has checked them. This appends them, stamped with the action, the acting user and the time, to the
 * action's list in {@code incident.additionalDetail}, and keeps the current assessed issue with its
 * history. The keys written here are owned by the server: they are always taken from the stored ticket,
 * so a client cannot rewrite or drop them. Other keys of the client's copy are kept as before.
 */
@Slf4j
@Service
public class ActionResponseService {

    private static final List<String> COST_FIELDS = List.of("componentCost", "transportCost");

    private final ObjectMapper mapper;

    @Autowired
    public ActionResponseService(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public void apply(IncidentRequest request, Incident stored) {
        Workflow workflow = request.getWorkflow();
        Incident incident = request.getIncident();
        Map<String, Object> stored0 = asMap(stored == null ? null : stored.getAdditionalDetail());
        Map<String, Object> detail = asMap(incident.getAdditionalDetail());
        for (String key : SERVER_OWNED_DETAIL_KEYS) {
            if (stored0.containsKey(key)) {
                detail.put(key, stored0.get(key));
            } else {
                detail.remove(key);
            }
        }

        String action = workflow == null || workflow.getAction() == null ? null : workflow.getAction().trim().toUpperCase();
        Map<String, Object> fields = asMap(workflow == null ? null : workflow.getAdditionalDetail());
        if (action != null && !fields.isEmpty()) {
            String by = request.getRequestInfo() != null && request.getRequestInfo().getUserInfo() != null
                    ? request.getRequestInfo().getUserInfo().getUuid() : null;
            long at = System.currentTimeMillis();

            Object assessed = fields.remove(ASSESSED_ISSUE);
            Map<String, Object> assessedIssue = asMap(assessed);
            if (StringUtils.isNotBlank(text(assessedIssue.get("type")))) {
                setAssessedIssue(detail, assessedIssue, action, by, at);
            }

            Object resolvedBy = fields.get(RESOLVED_BY);
            if (resolvedBy != null) {
                detail.put(RESOLVED_BY, resolvedBy);
            }

            // Costs are stored as numbers whichever form the client sent, so the index maps them one way.
            for (String cost : COST_FIELDS) {
                Long amount = fields.containsKey(cost) ? ActionRulesValidator.wholeRupees(fields.get(cost)) : null;
                if (amount != null) {
                    fields.put(cost, amount);
                }
            }

            if (!fields.isEmpty()) {
                Map<String, Object> entry = new LinkedHashMap<>();
                entry.put("action", action);
                entry.put("by", by);
                entry.put("at", at);
                if (!assessedIssue.isEmpty()) {
                    entry.put(ASSESSED_ISSUE, assessedIssue);
                }
                entry.putAll(fields);
                append(detail, responseKey(action), entry);
            }
        }
        incident.setAdditionalDetail(detail);
    }

    /** The additionalDetail list an action's responses are kept in. */
    static String responseKey(String action) {
        switch (action) {
            case "RESOLVE":
                return RESOLVE_RESPONSES;
            case "SPARE_PART_NEEDED":
                return SPC_RESPONSES;
            case "OUT_OF_WARRANTY":
            case "OOW_SPARE_PART":
            case "SUBMIT":
                return OOW_RESPONSES;
            case "SUBMIT_UPDATED_QUOTATION":
                return QUOTATION_REVISIONS;
            default:
                return ACTION_RESPONSES;
        }
    }

    private void setAssessedIssue(Map<String, Object> detail, Map<String, Object> value, String action, String by, long at) {
        Map<String, Object> previous = asMap(detail.get(ASSESSED_ISSUE));
        Map<String, Object> current = new LinkedHashMap<>();
        current.put("type", text(value.get("type")));
        current.put("subType", text(value.get("subType")));
        current.put("action", action);
        current.put("by", by);
        current.put("at", at);
        detail.put(ASSESSED_ISSUE, current);

        Map<String, Object> change = new LinkedHashMap<>(current);
        if (!previous.isEmpty()) {
            Map<String, Object> old = new LinkedHashMap<>();
            old.put("type", previous.get("type"));
            old.put("subType", previous.get("subType"));
            change.put("previous", old);
        }
        append(detail, ASSESSED_ISSUE_HISTORY, change);
    }

    @SuppressWarnings("unchecked")
    private static void append(Map<String, Object> detail, String key, Map<String, Object> entry) {
        Object existing = detail.get(key);
        List<Object> list = existing instanceof List ? new ArrayList<>((List<Object>) existing) : new ArrayList<>();
        list.add(entry);
        detail.put(key, list);
    }

    private Map<String, Object> asMap(Object value) {
        if (value == null) {
            return new LinkedHashMap<>();
        }
        try {
            return mapper.convertValue(value, new TypeReference<LinkedHashMap<String, Object>>() {});
        } catch (IllegalArgumentException e) {
            log.warn("additionalDetail is not an object; starting from an empty one");
            return new LinkedHashMap<>();
        }
    }

    private static String text(Object value) {
        return value == null ? null : StringUtils.trimToNull(String.valueOf(value));
    }
}

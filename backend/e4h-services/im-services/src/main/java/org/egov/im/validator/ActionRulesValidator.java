package org.egov.im.validator;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.im.web.models.ActionRule;
import org.egov.im.web.models.ActionRule.FieldRule;
import org.egov.im.web.models.ActionRule.FileRule;
import org.egov.im.web.models.Document;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Checks a workflow action's fields and attachments against {@code action-rules.json} (Q-11): the
 * server, not only the UI, rejects a missing, too-short or over-length text, an invalid cost and a
 * missing or unsupported attachment. Every failure is collected into one HTTP 400 with a code per
 * field, e.g. {@code IM_ISSUE_OBSERVED_TOO_SHORT}.
 *
 * <p>A rule matches on the action and the ticket's stored state; an action no rule matches is not
 * checked here. File size stays with filestore; the kind of a file is read from its documentType,
 * which clients send as a MIME type for images and videos and as the upper-case extension otherwise.
 */
@Slf4j
@Component
public class ActionRulesValidator {

    static final String RULES_RESOURCE = "/action-rules.json";
    private static final String COMMENTS = "comments";
    private static final Pattern WHOLE_NUMBER = Pattern.compile("-?\\d+");

    private final List<ActionRule> rules;

    @Autowired
    public ActionRulesValidator(ObjectMapper mapper) {
        this(load(mapper));
    }

    ActionRulesValidator(List<ActionRule> rules) {
        this.rules = rules;
        log.info("Loaded {} workflow action rules", rules.size());
    }

    /** The rule for {@code action} in {@code storedState}, if any. */
    Optional<ActionRule> ruleFor(String action, String storedState) {
        String state = StringUtils.trimToEmpty(storedState);
        return rules.stream()
                .filter(r -> r.getAction().equalsIgnoreCase(action))
                .filter(r -> r.getStates().isEmpty() || r.getStates().contains(state))
                .findFirst();
    }

    public void validate(IncidentRequest request, String storedState) {
        validate(request, storedState, null);
    }

    /** @param mdmsData the Incident masters fetched for the update, for fields whose values come from MDMS */
    public void validate(IncidentRequest request, String storedState, Object mdmsData) {
        Workflow workflow = request.getWorkflow();
        if (workflow == null || StringUtils.isBlank(workflow.getAction())) {
            return;
        }
        Optional<ActionRule> rule = ruleFor(workflow.getAction().trim(), storedState);
        if (rule.isEmpty()) {
            return;
        }
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldRule field : rule.get().getFields()) {
            checkField(field, workflow, mdmsData, errors);
        }
        if (rule.get().getFiles() != null) {
            checkFiles(rule.get().getFiles(), workflow.getVerificationDocuments(), errors);
        }
        if (!errors.isEmpty()) {
            log.info("Refusing {} on {}: {}", workflow.getAction(), request.getIncident().getIncidentId(), errors.keySet());
            throw new CustomException(errors);
        }
    }

    private void checkField(FieldRule field, Workflow workflow, Object mdmsData, Map<String, String> errors) {
        Object raw = valueOf(field.getKey(), workflow);
        String code = "IM_" + snake(field.getKey());
        String label = field.getKey();
        boolean required = field.isRequired()
                || (field.getPairedWith() != null && !isBlank(valueOf(field.getPairedWith(), workflow)));
        if (isBlank(raw)) {
            if (required) {
                errors.put(code + "_REQUIRED", label + " is required");
            }
            return;
        }
        if ("wholeRupee".equals(field.getType())) {
            Long amount = wholeRupees(raw);
            if (amount == null || (field.getMin() != null && amount < field.getMin())) {
                errors.put(code + "_INVALID", label + " must be a whole rupee amount"
                        + (field.getMin() != null ? " of at least " + field.getMin() : ""));
            }
            return;
        }
        String text = String.valueOf(raw);
        if (field.isTrim()) {
            text = text.trim();
        }
        if (field.getAllowed() != null && !field.getAllowed().contains(text)) {
            errors.put(code + "_INVALID", label + " must be one of " + field.getAllowed());
            return;
        }
        if (field.getMdmsMaster() != null && !activeCodes(mdmsData, field.getMdmsMaster()).contains(text)) {
            errors.put(code + "_INVALID", label + " must be one of the Incident." + field.getMdmsMaster() + " options");
            return;
        }
        if (field.getMinLength() != null && text.length() < field.getMinLength()) {
            errors.put(code + "_TOO_SHORT", label + " needs at least " + field.getMinLength() + " characters");
        }
        if (field.getMaxLength() != null && text.length() > field.getMaxLength()) {
            errors.put(code + "_TOO_LONG", label + " can have at most " + field.getMaxLength() + " characters");
        }
    }

    private void checkFiles(FileRule rule, List<Document> documents, Map<String, String> errors) {
        // A video arrives as its original and an HLS stream sharing one documentUid: one file.
        Map<String, String> kindByFile = new LinkedHashMap<>();
        for (Document d : documents == null ? Collections.<Document>emptyList() : documents) {
            if (d == null || StringUtils.isBlank(d.getFileStoreId())) {
                continue;
            }
            String file = StringUtils.isNotBlank(d.getDocumentUid()) ? d.getDocumentUid() : d.getFileStoreId();
            String kind = kindOf(d.getDocumentType());
            kindByFile.merge(file, kind, (a, b) -> "video".equals(a) || "video".equals(b) ? "video" : a);
        }
        int count = kindByFile.size();
        if (count < rule.getMin()) {
            errors.put("IM_FILES_REQUIRED", "Attach at least " + rule.getMin() + " file(s)");
        }
        if (rule.getMax() != null && count > rule.getMax()) {
            errors.put("IM_FILES_TOO_MANY", "Attach at most " + rule.getMax() + " file(s)");
        }
        long videos = kindByFile.values().stream().filter("video"::equals).count();
        if (rule.getMaxVideos() != null && videos > rule.getMaxVideos()) {
            errors.put("IM_VIDEOS_TOO_MANY", "Attach at most " + rule.getMaxVideos() + " video(s)");
        }
        if (!rule.getTypes().isEmpty()) {
            Set<String> wrong = new LinkedHashSet<>(kindByFile.values());
            wrong.removeAll(rule.getTypes());
            if (!wrong.isEmpty()) {
                errors.put("IM_FILE_TYPE_NOT_ALLOWED", "Allowed file types: " + rule.getTypes());
            }
        }
    }

    /** image, video, pdf, doc or other, from a MIME type or an upper-case extension. */
    static String kindOf(String documentType) {
        String t = StringUtils.trimToEmpty(documentType).toLowerCase(Locale.ROOT);
        if (t.startsWith("image/") || Set.of("jpg", "jpeg", "png").contains(t)) return "image";
        if (t.startsWith("video/") || "hls".equals(t) || Set.of("mp4", "mov", "3gp").contains(t)) return "video";
        if ("application/pdf".equals(t) || "pdf".equals(t)) return "pdf";
        if (Set.of("doc", "docx", "xls", "xlsx", "application/msword").contains(t)) return "doc";
        return "other";
    }

    /** Active codes of an Incident master in the MDMS response; empty (so nothing passes) when it is missing. */
    private static Set<String> activeCodes(Object mdmsData, String master) {
        try {
            List<Map<String, Object>> rows = JsonPath.read(mdmsData, "$.MdmsRes.Incident." + master);
            Set<String> codes = new LinkedHashSet<>();
            for (Map<String, Object> row : rows) {
                if (row.get("code") != null && !Boolean.FALSE.equals(row.get("active"))) {
                    codes.add(String.valueOf(row.get("code")));
                }
            }
            return codes;
        } catch (Exception e) {
            log.warn("MDMS Incident.{} is missing; no value of it is accepted", master);
            return Collections.emptySet();
        }
    }

    @SuppressWarnings("unchecked")
    private static Object valueOf(String key, Workflow workflow) {
        if (COMMENTS.equals(key)) {
            return workflow.getComments();
        }
        Object node = workflow.getAdditionalDetail();
        for (String part : key.split("\\.")) {
            if (!(node instanceof Map)) {
                return null;
            }
            node = ((Map<String, Object>) node).get(part);
        }
        return node;
    }

    private static boolean isBlank(Object value) {
        return value == null || (value instanceof String s && s.trim().isEmpty());
    }

    /** The amount when {@code raw} is a whole number of rupees (no decimals, no text), otherwise null. */
    public static Long wholeRupees(Object raw) {
        try {
            if (raw instanceof Number n) {
                BigDecimal value = new BigDecimal(n.toString());
                return value.stripTrailingZeros().scale() <= 0 ? value.longValueExact() : null;
            }
            String s = String.valueOf(raw).trim();
            return WHOLE_NUMBER.matcher(s).matches() ? Long.parseLong(s) : null;
        } catch (ArithmeticException | NumberFormatException e) {
            return null;
        }
    }

    private static String snake(String key) {
        return key.replace('.', '_').replaceAll("([a-z0-9])([A-Z])", "$1_$2").toUpperCase(Locale.ROOT);
    }

    private static List<ActionRule> load(ObjectMapper mapper) {
        try (InputStream in = ActionRulesValidator.class.getResourceAsStream(RULES_RESOURCE)) {
            if (in == null) {
                throw new IllegalStateException(RULES_RESOURCE + " not found on the classpath");
            }
            return mapper.readValue(in, new TypeReference<List<ActionRule>>() {});
        } catch (java.io.IOException e) {
            throw new IllegalStateException("Could not read " + RULES_RESOURCE, e);
        }
    }
}

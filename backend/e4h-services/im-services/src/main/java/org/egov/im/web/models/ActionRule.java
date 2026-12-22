package org.egov.im.web.models;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * What one workflow action must carry, as in {@code action-rules.json} (Q-11). Shaped like a future
 * MDMS Incident.ActionRules record, so moving the rules to MDMS only swaps the loader.
 */
@Data
@NoArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class ActionRule {

    private String action;

    /** The stored states the rule applies in; empty means every state. */
    private List<String> states = new ArrayList<>();

    private List<FieldRule> fields = new ArrayList<>();

    /** Null means the action's attachments are not checked. */
    private FileRule files;

    @Data
    @NoArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class FieldRule {
        /** {@code comments} is workflow.comments; any other key is read from workflow.additionalDetail (dots for nesting). */
        private String key;
        private boolean required;
        /** Applied after trimming when {@code trim} is set, so whitespace-only text is empty. */
        private Integer minLength;
        private Integer maxLength;
        private boolean trim;
        /** Required whenever this other key has a value (e.g. the sub-type once a type is chosen). */
        private String pairedWith;
        /** {@code text} (default) or {@code wholeRupee}: a whole number of rupees, no decimals. */
        private String type;
        /** Smallest allowed wholeRupee value. */
        private Long min;
        /** The only values allowed, when set. */
        private List<String> allowed;
        /** An Incident MDMS master whose active codes are the only values allowed (e.g. ResolvedBy). */
        private String mdmsMaster;
    }

    @Data
    @NoArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class FileRule {
        private int min;
        private Integer max;
        private Integer maxVideos;
        /** File kinds: image, video, pdf, doc. */
        private List<String> types = new ArrayList<>();
    }
}

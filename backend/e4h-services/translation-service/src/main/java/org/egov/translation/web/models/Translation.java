package org.egov.translation.web.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** The suggestion for one message. The text is null unless the status is TRANSLATED. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Translation {
    private String code;
    private String module;
    private String locale;
    private String message;
    private TranslationStatus status;
}

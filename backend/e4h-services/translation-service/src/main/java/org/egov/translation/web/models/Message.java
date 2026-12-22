package org.egov.translation.web.models;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** An English localization message. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Message {
    private String code;
    private String module;
    private String message;
}

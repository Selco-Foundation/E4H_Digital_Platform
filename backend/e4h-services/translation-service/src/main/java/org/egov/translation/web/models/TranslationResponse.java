package org.egov.translation.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TranslationResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    private String provider;

    @JsonProperty("Translations")
    private List<Translation> translations;
}

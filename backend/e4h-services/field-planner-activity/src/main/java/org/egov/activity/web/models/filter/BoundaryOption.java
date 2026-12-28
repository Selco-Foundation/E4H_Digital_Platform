package org.egov.activity.web.models.filter;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** A district (districtCode absent) or a block (districtCode set) with its localized name. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class BoundaryOption {

    @JsonProperty("code")
    private String code;

    /** Localized boundary name; the code when no localization exists. */
    @JsonProperty("name")
    private String name;

    @JsonProperty("districtCode")
    private String districtCode;
}

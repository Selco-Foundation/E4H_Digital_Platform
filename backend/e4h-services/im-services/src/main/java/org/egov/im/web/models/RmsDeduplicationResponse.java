package org.egov.im.web.models;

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
public class RmsDeduplicationResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    /** True when the facility has an open ticket of one of the blocking sub-types. */
    @JsonProperty("duplicate")
    private Boolean duplicate;

    /** Number of open tickets at the facility across the blocking sub-types. */
    @JsonProperty("count")
    private Integer count;

    /** ServiceDefs sub-types whose RMSDeduplicationCategory covers the alert sub-type (or is ALL). */
    @JsonProperty("blockingSubTypes")
    private List<String> blockingSubTypes;
}

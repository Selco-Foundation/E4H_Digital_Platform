package org.egov.im.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.annotations.ApiModel;

import java.util.ArrayList;
import java.util.List;

import org.hibernate.validator.constraints.SafeHtml;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.Valid;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.Builder;

/**
 * BPA application object to capture the details of land, land owners, and address of the land.
 */
@ApiModel(description = "BPA application object to capture the details of land, land owners, and address of the land.")
@Validated
@jakarta.annotation.Generated(value = "org.egov.codegen.SpringBootCodegen", date = "2020-07-15T11:35:33.568+05:30")

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class Workflow   {
        @SafeHtml
        @JsonProperty("action")
        private String action = null;

        @JsonProperty("assignes")
        @Valid
        private List<String> assignes = null;

        @SafeHtml
        @JsonProperty("comments")
        private String comments = null;

        @JsonProperty("verificationDocuments")
        @Valid
        private List<Document> verificationDocuments = null;

        @JsonProperty("rating")
        private Integer rating = null;

        @JsonProperty("sendBackReason")
        private SendBackReason sendBackReason;

        @SafeHtml
        @JsonProperty("outOfScopeReason")
        private String outOfScopeReason = null;

        @JsonProperty("onHoldReason")
        @Valid
        private OnHoldReason onHoldReason;

        /**
         * The action's own fields (issue observed, costs, Resolved By, assessed issue...), validated
         * against action-rules.json (Q-11). im-services records them on the incident itself; clients
         * no longer edit incident.additionalDetail for this.
         */
        @JsonProperty("additionalDetail")
        private Object additionalDetail = null;

        public Workflow addAssignesItem(String assignesItem) {
            if (this.assignes == null) {
            this.assignes = new ArrayList<>();
            }
        this.assignes.add(assignesItem);
        return this;
        }

        public Workflow addVarificationDocumentsItem(Document verificationDocumentsItem) {
            if (this.verificationDocuments == null) {
            this.verificationDocuments = new ArrayList<>();
            }
        this.verificationDocuments.add(verificationDocumentsItem);
        return this;
        }

}


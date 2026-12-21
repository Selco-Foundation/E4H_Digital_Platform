package org.egov.hrms.web.contract;

import java.util.List;

import javax.validation.constraints.Size;

import org.apache.commons.lang3.StringUtils;
import org.springframework.util.CollectionUtils;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;


@AllArgsConstructor
@Getter
@NoArgsConstructor
@Setter
@ToString
@Builder
public class EmployeeSearchCriteria {
	
	public List<String> codes;
	
	public List<String> names;
	
	public List<String> departments;
	
	public List<String> designations;
	
	public Long asOnDate;

	public List<String> roles;
	
	public List<Long> ids;
	
	public List<String> employeestatuses;
	
	public List<String> employeetypes;
	
	public List<String> uuids;
	
	public List<Long> positions;
	
	public Boolean isActive;

	@Size(max = 250)
	public String tenantId;
	
	public String phone;
	
	public List<String> boundaryCodes;

	public Boolean searchOnlyInBoundary;

	/**
	 * Load jurisdictions[].roles. Set by the controller, never by the caller: the v2 API turns it
	 * on, v1 leaves it off so its response shape is unchanged. The update path turns it on too,
	 * because the role-preserving merge in EmployeeService reads the roles off the record it
	 * loads - without it the merge silently has nothing to preserve.
	 */
	public Boolean includeJurisdictionRoles;

	/**
	 * Optional free-text "contains" search, case-insensitive. Matched only against columns hrms
	 * owns in plain text (employee.code). Name and mobile live on the egov-user record, where they
	 * are encrypted, so they cannot be matched with a LIKE here - use names / phone for those.
	 */
	public String searchText;

	public Integer offset;
	
	public Integer limit;

	public boolean isCriteriaEmpty(EmployeeSearchCriteria criteria) {
		if(CollectionUtils.isEmpty(criteria.getCodes()) && CollectionUtils.isEmpty(criteria.getNames()) 
				&& CollectionUtils.isEmpty(criteria.getDepartments()) && CollectionUtils.isEmpty(criteria.getDesignations())
				&& CollectionUtils.isEmpty(criteria.getIds()) && CollectionUtils.isEmpty(criteria.getEmployeestatuses())
				&& CollectionUtils.isEmpty(criteria.getEmployeetypes()) && CollectionUtils.isEmpty(criteria.getUuids())
				&& CollectionUtils.isEmpty(criteria.getPositions()) && StringUtils.isEmpty(criteria.getTenantId())
				&& CollectionUtils.isEmpty(criteria.getRoles()) && null == criteria.getAsOnDate()
				&& CollectionUtils.isEmpty(criteria.getBoundaryCodes())) {
			return true;
		}else {
			return false;
		}
	}

}

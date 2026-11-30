package org.egov.im.repository;

import lombok.extern.slf4j.Slf4j;
import org.egov.im.repository.rowmapper.IMQueryBuilder;
import org.egov.im.repository.rowmapper.IMRowMapper;
import org.egov.im.util.IMUtils;
import org.egov.im.util.IMConstants;
import org.egov.im.util.OnHoldSystemFunctional;
import org.egov.im.web.models.IncidentWrapper;
import org.egov.im.web.models.RequestSearchCriteria;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.egov.common.exception.InvalidTenantIdException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Repository
@Slf4j
public class IMRepository {


    private IMQueryBuilder queryBuilder;

    private IMRowMapper rowMapper;

    private JdbcTemplate jdbcTemplate;

    private IMUtils utils;


    @Autowired
    public IMRepository(IMQueryBuilder queryBuilder, IMRowMapper rowMapper, JdbcTemplate jdbcTemplate, IMUtils utils) {
        this.queryBuilder = queryBuilder;
        this.rowMapper = rowMapper;
        this.jdbcTemplate = jdbcTemplate;
        this.utils = utils;
    }




    /**
     * searches services based on search criteria and then wraps it into serviceWrappers
     * @param criteria
     * @return
     */
    public List<IncidentWrapper> getIncidentWrappers(RequestSearchCriteria criteria){
        List<Incident> incidents = getIncidents(criteria);
        List<String> serviceRequestids = incidents.stream().map(Incident::getIncidentId).collect(Collectors.toList());
        Map<String, Workflow> idToWorkflowMap = new HashMap<>();
        List<IncidentWrapper> serviceWrappers = new ArrayList<>();

        for(Incident incident : incidents){
        	IncidentWrapper serviceWrapper = IncidentWrapper.builder().incident(incident).workflow(idToWorkflowMap.get(incident.getIncidentId())).build();
            serviceWrappers.add(serviceWrapper);
        }
        return serviceWrappers;
    }

    /**
     * searches services based on search criteria
     * @param criteria
     * @return
     */
    public List<Incident> getIncidents(RequestSearchCriteria criteria) {

        String tenantId = criteria.getTenantId();
        List<Object> preparedStmtList = new ArrayList<>();
        String query = queryBuilder.getPGRSearchQuery(criteria, preparedStmtList);
        try {
            query = utils.replaceSchemaPlaceholder(query, tenantId);
        } catch (Exception e) {
            throw new CustomException("PGR_UPDATE_ERROR",
                    "TenantId length is not sufficient to replace query schema in a multi state instance");
        }
        
        List<Incident> services =  jdbcTemplate.query(query, preparedStmtList.toArray(), rowMapper);
        return services;
    }

    /**
     * Returns the count based on the search criteria
     * @param criteria
     * @return
     */
    public Integer getCount(RequestSearchCriteria criteria) {

        String tenantId = criteria.getTenantId();
        List<Object> preparedStmtList = new ArrayList<>();
        String query = queryBuilder.getCountQuery(criteria, preparedStmtList);
        try {
            query = utils.replaceSchemaPlaceholder(query, tenantId);
        } catch (Exception e) {
            throw new CustomException("PGR_REQUEST_COUNT_ERROR",
                    "TenantId length is not sufficient to replace query schema in a multi state instance");
        }
        Integer count =  jdbcTemplate.queryForObject(query, preparedStmtList.toArray(), Integer.class);
        return count;
    }


	public Map<String, Integer> fetchDynamicData(String tenantId) {
		List<Object> preparedStmtListCompalintsResolved = new ArrayList<>();
		String query = queryBuilder.getResolvedComplaints(tenantId,preparedStmtListCompalintsResolved );
        try {
            query = utils.replaceSchemaPlaceholder(query, tenantId);
        } catch (Exception e) {
            throw new CustomException("PGR_SEARCH_ERROR",
                    "TenantId length is not sufficient to replace query schema in a multi state instance");
        }
		int complaintsResolved = jdbcTemplate.queryForObject(query,preparedStmtListCompalintsResolved.toArray(),Integer.class);

		List<Object> preparedStmtListAverageResolutionTime = new ArrayList<>();
		query = queryBuilder.getAverageResolutionTime(tenantId, preparedStmtListAverageResolutionTime);
        try {
            query = utils.replaceSchemaPlaceholder(query, tenantId);
        } catch (Exception e) {
            throw new CustomException("PGR_SEARCH_ERROR",
                    "TenantId length is not sufficient to replace query schema in a multi state instance");
        }
		int averageResolutionTime = jdbcTemplate.queryForObject(query, preparedStmtListAverageResolutionTime.toArray(),Integer.class);

		Map<String, Integer> dynamicData = new HashMap<String,Integer>();
		dynamicData.put(IMConstants.COMPLAINTS_RESOLVED, complaintsResolved);
		dynamicData.put(IMConstants.AVERAGE_RESOLUTION_TIME, averageResolutionTime);

		return dynamicData;
	}

	/**
	 * Sets {@code boundarycode} and {@code block} on all rows in {@code eg_incident_v2}
	 * for the given {@code facilityid} and {@code tenantid}.
	 *
	 * @return number of rows updated
	 */
	public int updateIncidentBoundaryCodeByFacility(String tenantId, String facilityId, String newBoundaryCode,
													String newBlockCode, String lastModifiedBy) {
		log.trace("IMRepository::updateIncidentBoundaryCodeByFacility method invoked");
		String query = "UPDATE {schema}.eg_incident_v2 SET boundarycode = ?, block = ?, lastmodifiedtime = ?, lastmodifiedby = ? "
				+ "WHERE facilityid = ? AND tenantid = ?";
		try {
			query = utils.replaceSchemaPlaceholder(query, tenantId);
		} catch (Exception e) {
			log.error("Failed to replace schema placeholder for incident boundary update, tenantId: {}", tenantId, e);
			throw new CustomException("PGR_UPDATE_ERROR",
					"TenantId length is not sufficient to replace query schema in a multi state instance");
		}
		long now = System.currentTimeMillis();
		log.debug("Updating incident boundarycode for facilityId={}, tenantId={}", facilityId, tenantId);
		int updated = jdbcTemplate.update(query, newBoundaryCode, newBlockCode, now, lastModifiedBy, facilityId, tenantId);
		log.info("Updated boundarycode/block on {} incident row(s) for facilityId={}", updated, facilityId);
		return updated;
	}

	/**
	 * Returns the uuid of the mapped vendor persisted against an incident, or null if the ticket has
	 * never been handed to a resolver.
	 *
	 * <p>Only the one column is selected: this sits on the ticket-update request path and the caller
	 * has no use for the rest of the row. A null column and an unknown incident are indistinguishable
	 * here, and both send the caller on to its next fallback.
	 */
	public String fetchMappedVendorUuid(String tenantId, String id) {
		log.trace("IMRepository::fetchMappedVendorUuid method invoked");
		if (id == null || id.isEmpty()) {
			return null;
		}

		String query = "SELECT mapped_vendor_uuid FROM {schema}.eg_incident_v2 WHERE id = ?";
		try {
			query = utils.replaceSchemaPlaceholder(query, tenantId);
		} catch (Exception e) {
			log.error("Failed to replace schema placeholder for mapped vendor lookup, tenantId: {}", tenantId, e);
			throw new CustomException("PGR_SEARCH_ERROR",
					"TenantId length is not sufficient to replace query schema in a multi state instance");
		}

		ResultSetExtractor<String> extractor = rs -> {
			if (!rs.next()) {
				log.info("No incident row found for id={}, mapped vendor cannot be carried forward from db", id);
				return null;
			}
			String uuid = rs.getString("mapped_vendor_uuid");
			return uuid == null || uuid.isEmpty() ? null : uuid;
		};
		return jdbcTemplate.query(query, extractor, id);
	}

	/**
	 * Number of tickets at the facility, of any of the given sub-types, that are not in a terminal
	 * workflow state (resolved, rejected or closed).
	 */
	public int countOpenIncidentsAtFacility(String tenantId, String facilityId, Collection<String> incidentSubTypes) {
		log.trace("IMRepository::countOpenIncidentsAtFacility method invoked");
		if (incidentSubTypes == null || incidentSubTypes.isEmpty()) {
			return 0;
		}

		String subTypePlaceholders = String.join(",", Collections.nCopies(incidentSubTypes.size(), "?"));
		String query = "SELECT count(*) FROM {schema}.eg_incident_v2 WHERE facilityid = ? "
				+ "AND incidentsubtype IN (" + subTypePlaceholders + ") "
				+ "AND applicationstatus NOT IN (?,?,?,?)";
		query = replaceSchema(query, tenantId, "PGR_REQUEST_COUNT_ERROR");

		List<Object> params = new ArrayList<>();
		params.add(facilityId);
		params.addAll(incidentSubTypes);
		params.add(IMConstants.RESOLVED);
		params.add(IMConstants.REJECTED);
		params.add(IMConstants.CLOSED_AFTER_RESOLUTION);
		params.add(IMConstants.CLOSED_AFTER_REJECTION);

		Integer count = jdbcTemplate.queryForObject(query, Integer.class, params.toArray());
		return count == null ? 0 : count;
	}

	/**
	 * Every ticket currently in {@code OUT_OF_WARRANTY_ON_HOLD} under the given state tenant, oldest first.
	 */
	public List<Map<String, Object>> fetchOnHoldTickets(String tenantId) {
		log.trace("IMRepository::fetchOnHoldTickets method invoked");
		String query = "SELECT id, incidentid, tenantid, boundarycode, systemfunctional FROM {schema}.eg_incident_v2 "
				+ "WHERE applicationstatus = ? AND (tenantid = ? OR tenantid LIKE ?) ORDER BY createdtime";
		query = replaceSchema(query, tenantId, "PGR_SEARCH_ERROR");
		return jdbcTemplate.queryForList(query, IMConstants.OUT_OF_WARRANTY_ON_HOLD, tenantId, tenantId + ".%");
	}

	/**
	 * Sets {@code systemfunctional = ON_HOLD} on every on-hold ticket under the given state tenant that
	 * does not have it yet, saving the previous value in {@code additionaldetails.systemFunctionalBeforeOnHold}
	 * so it is restored when the ticket leaves hold. {@code lastmodifiedtime} is left alone.
	 *
	 * @return number of rows updated
	 */
	public int markOnHoldTicketsSystemFunctional(String tenantId) {
		log.trace("IMRepository::markOnHoldTicketsSystemFunctional method invoked");
		String query = "UPDATE {schema}.eg_incident_v2 SET "
				+ "additionaldetails = jsonb_set("
				+ "  CASE WHEN jsonb_typeof(additionaldetails) = 'object' THEN additionaldetails ELSE '{}'::jsonb END, "
				+ "  '{" + OnHoldSystemFunctional.BEFORE_ON_HOLD_KEY + "}', "
				+ "  COALESCE(to_jsonb(systemfunctional), 'null'::jsonb)), "
				+ "systemfunctional = ? "
				+ "WHERE applicationstatus = ? AND systemfunctional IS DISTINCT FROM ? "
				+ "AND (tenantid = ? OR tenantid LIKE ?)";
		query = replaceSchema(query, tenantId, "PGR_UPDATE_ERROR");
		int updated = jdbcTemplate.update(query, IMConstants.SYSTEM_FUNCTIONAL_ON_HOLD, IMConstants.OUT_OF_WARRANTY_ON_HOLD,
				IMConstants.SYSTEM_FUNCTIONAL_ON_HOLD, tenantId, tenantId + ".%");
		log.info("Marked {} on-hold incident row(s) with systemfunctional=ON_HOLD for tenantId={}", updated, tenantId);
		return updated;
	}

	private String replaceSchema(String query, String tenantId, String errorCode) {
		try {
			return utils.replaceSchemaPlaceholder(query, tenantId);
		} catch (Exception e) {
			log.error("Failed to replace schema placeholder, tenantId: {}", tenantId, e);
			throw new CustomException(errorCode,
					"TenantId length is not sufficient to replace query schema in a multi state instance");
		}
	}



}

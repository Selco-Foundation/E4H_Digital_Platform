package org.egov.hrms.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.egov.hrms.web.contract.EmployeeSearchCriteria;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class EmployeeQueryBuilderSearchTextTest {

	private final EmployeeQueryBuilder builder = new EmployeeQueryBuilder();

	private String where(EmployeeSearchCriteria criteria, List<Object> preparedStmtList) {
		StringBuilder sql = new StringBuilder();
		builder.addWhereClause(criteria, sql, preparedStmtList);
		return sql.toString();
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = {"", "   "})
	void blankSearchTextLeavesWhereClauseUnchanged(String searchText) {
		EmployeeSearchCriteria base = EmployeeSearchCriteria.builder().tenantId("pg").isActive(true).build();
		EmployeeSearchCriteria withText = EmployeeSearchCriteria.builder().tenantId("pg").isActive(true).searchText(searchText).build();

		List<Object> baseParams = new ArrayList<>();
		List<Object> textParams = new ArrayList<>();

		assertEquals(where(base, baseParams), where(withText, textParams));
		assertEquals(baseParams, textParams);
	}

	@Test
	void searchTextAddsBracketedCodeMatchAfterExistingFilters() {
		EmployeeSearchCriteria criteria = EmployeeSearchCriteria.builder()
				.tenantId("pg").codes(Collections.singletonList("EMP-1")).searchText("  emp ").build();
		List<Object> preparedStmtList = new ArrayList<>();

		String sql = where(criteria, preparedStmtList);

		assertTrue(sql.contains(" and employee.code IN ("), sql);
		assertTrue(sql.endsWith(" and (employee.code ILIKE ? ESCAPE '\\')"), sql);
		assertEquals(Arrays.asList("pg", "EMP-1", "%emp%"), preparedStmtList);
		assertFalse(sql.contains("emp ") || sql.contains("'%emp%'"), "user text must never be concatenated into SQL");
	}

	@Test
	void wildcardsInSearchTextAreEscaped() {
		EmployeeSearchCriteria criteria = EmployeeSearchCriteria.builder().tenantId("pg").searchText("a%b_c\\d").build();
		List<Object> preparedStmtList = new ArrayList<>();

		where(criteria, preparedStmtList);

		assertEquals("%a\\%b\\_c\\\\d%", preparedStmtList.get(1));
	}
}

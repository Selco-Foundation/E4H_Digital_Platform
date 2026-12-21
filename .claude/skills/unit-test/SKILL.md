---
name: unit-test
description: Use after a backend code change, or when asked for unit tests. Writes JUnit 5 + Mockito tests in the repo's existing style for the changed classes and runs them with Maven.
---

Write unit tests for changed backend code, matching the tests already in that module.

## 1. Find what to test

- **What changed:** `git diff --name-only` (plus staged changes), or the class the developer names. Test the changed service, validator, enrichment and controller classes.
- **Versions:** check the service's `pom.xml` first.
  - Most services are Java 17 with `jakarta.*`.
  - The legacy services are Java 8 with `javax.*`: `egov-workflow-v2`, `egov-idgen`, `egov-notification-sms`, `inbox`, `egov-user`.
  - Write JUnit 5 tests: `org.junit.jupiter.api.Test`. Many modules also have JUnit 4 (`junit:junit`) on the classpath, e.g. `project/pom.xml`, so `org.junit.Test` will compile. Never import it in a new test. Use JUnit 4 (`@RunWith`) only if all the module's existing tests use it.
  - Spring Boot 3.4+ modules (`asset-registry`, `rms-service`, `processor-services`, `health-facility-registry`): use `@MockitoBean` (`org.springframework.test.context.bean.override.mockito`), not the deprecated `@MockBean`.
- **Existing tests:** look at the module's `src/test/java` and copy its style. Don't add new test libraries.
  - Some modules have no tests, or almost none: `egov-mdms-service-v2`, `egov-notification-sms`, `bulk-indexer`, and `egov-hrms` (one query-builder test). For these, follow the `project` references in step 2, and check that the `pom.xml` has `spring-boot-starter-test`; if it doesn't, tell the developer before adding it.

## 2. Style (follow these references)

- **Service tests:** `backend/e4h-services/project/src/test/java/org/egov/project/service/ProjectFacilityServiceTest.java`
  - `@ExtendWith(MockitoExtension.class)`
  - `@InjectMocks` for the class under test; `@Mock`/`@Spy` for its dependencies
  - `@DisplayName("should …")` on each test
  - static imports from `org.junit.jupiter.api.Assertions` and `org.mockito.Mockito`
- **Controller tests:** `backend/e4h-services/project/src/test/java/org/egov/project/web/controllers/ProjectFacilityApiControllerTest.java`
  - `@WebMvcTest(<Controller>.class)`, with `@MockBean` for services (`@MockitoBean` on Spring Boot 3.4+)
- **Test data:** reuse the module's builders where they exist, e.g. `project/src/test/java/org/egov/project/helper/*TestBuilder.java`. Otherwise add a small builder in the same style, not large inline JSON.
- **Location:** put the test under `src/test/java` in the same package as the class, named `<ClassName>Test`.

## 3. Cases to cover

- happy path
- validation failure (missing or invalid field throws the expected `CustomException` or error code)
- role or permission not allowed
- invalid workflow action for the current state, where relevant
- the right Kafka topic is published to. Match the module's producer signature first:
  - `push(topic, value)` (most services, e.g. `asset-registry`, `rms-service`, `vendor-registry`): `verify(producer).push(eq("<topic>"), any())`
  - `push(tenantId, topic, value)` (`im-services`, `egov-hrms`): `verify(producer).push(anyString(), eq("<topic>"), any())`
  - modules on `health-services-common` (e.g. `project`): check the signature its existing tests verify.
- edge cases the change introduced (nulls, empty lists, boundaries)

Mock Kafka, HTTP clients (`ServiceRequestRepository`, `RestTemplate`), the DB and other services. Never connect to real infrastructure.

## 4. Run

```bash
mvn -f backend/<group>/<service>/pom.xml test -Dtest=<ClassName>
```

- The first run downloads dependencies. Modules that use `health-services-common` (`project`, `field-planner`, `field-planner-activity`, `amc-scheduler-service`, `im-services-analytics`, `vendor-registry`) need its SNAPSHOT from the eGov Nexus repositories in the `pom.xml`. If Maven can't resolve it, report the network or repository error; don't change versions to work around it.
- Report the result honestly, including any failures.
- If a test fails, fix the test, not the production code. The exception is when the failure shows a real bug: then stop and report the bug to the developer.
- Don't use `-DskipTests` or `@Disabled` to make the build pass.

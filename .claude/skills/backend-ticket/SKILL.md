---
name: backend-ticket
description: Use when starting or analysing a backend ticket or issue. Lists the affected APIs and workflow states, drafts Postman requests and test cases with the correct RequestInfo, and names the persister YAML, migration and Kafka topic to check if data doesn't show up.
---

Analyse a backend ticket before any code is changed. This skill makes **no code changes**.

## 1. Read the ticket

- With an issue number (same commands as the `github` skill):
  - `gh issue view <n> --json number,title,state,labels,assignees,body --jq '{number, title, state, labels: [.labels[].name], assignees: [.assignees[].login], body}'`
  - Latest comments only: `gh issue view <n> --json comments --jq '.comments[-5:][] | {author: .author.login, body}'`
- Without a number, or if `gh` isn't available: use the ticket text the developer pasted.

## 2. Find the service(s)

Map the ticket's wording to services with the **Services** table in `backend/CLAUDE.md`, then work only inside those service folders. Don't scan every service.

## 3. Affected APIs

- Grep the service's `web/controllers/` (or `web/controller/`) for `@RequestMapping`, `@PostMapping` and `@GetMapping`.
- Prefix each path with the context path from `src/main/resources/application.properties`. Check both keys: `server.servlet.context-path` (Spring Boot 2+/3) and the older `server.context-path` (used in im-services, inbox, rms-service, egov-idgen, egov-mdms-service-v2 and others).
- Output a table: full path | controller#method | request model | new or changed.

## 4. Workflow states

Find the business service the code uses:
- **Constants:** for example `im-services/src/main/java/org/egov/im/util/IMConstants.java` (`IM_BUSINESSSERVICE = "Incident"`, `Incident_High`, …).
- **Configs:**
  - `im-services/src/main/resources/workflowConfig.json`
  - Java migrations that change workflow data, e.g. `im-services/src/main/java/db/migration/main/V20250819140200__update_business_service.java`

For the part the ticket touches, output: state → action → next state → allowed roles.

The deployed workflow can differ from the repo. Give the request to confirm it: `POST {{base_url}}/egov-workflow-v2/egov-wf/businessservice/_search?tenantId={{tenantId}}&businessServices=<name>`.

## 5. Postman requests and test cases

Match the existing collections. First look for a collection in the ticket's service (`git ls-files '*postman_collection.json'`). If it has none, use `backend/e4h-services/project/src/test/resources/postman/Project_Works.postman_collection.json` as the reference.

- **Variables:**
  - One `{{base_url}}`, with the service's context path in the request URL (e.g. `{{base_url}}/project/v1/_create`).
  - `{{token}}` and `{{base_url}}` come from the developer's Postman environment; don't add them as collection variables.
  - `{{tenantId}}` and IDs that a later request needs are collection variables. IDs start empty and are filled as the collection runs.
- **`RequestInfo`:** write it into every request body, with `"authToken": "{{token}}"`. Don't add an auth header.
  ```json
  "RequestInfo": {
    "apiId": "Rainmaker", "ver": "1.0", "msgId": "{{$timestamp}}|en_IN",
    "authToken": "{{token}}",
    "userInfo": { "uuid": "<uuid>", "userName": "<user>", "tenantId": "{{tenantId}}",
                  "roles": [ { "code": "<ROLE_CODE>", "tenantId": "{{tenantId}}" } ] }
  }
  ```
- **Order:** a flat list of requests in the order they run (create, then search, then update), as in the reference. Put them in folders only if the service's existing collection does.
- **Tests:** `pm.test("status 200", () => pm.response.to.have.status(200));`. Save IDs for later requests with `pm.collectionVariables.set('planId', pm.response.json().plan.id);`. Check the real response envelope key in the code first; envelopes differ between services.
- **Cases to cover:**
  - valid request
  - validation failure (missing or invalid field)
  - role not allowed
  - invalid workflow action for the current state
  - search returns the created or updated record
- **Saving:** output the collection as importable JSON. Save it to `<service>/src/test/resources/postman/` only when the developer asks.

## 6. If data doesn't show up

List these for the ticket's service:
1. **Kafka topics** the service publishes to, from `application.properties`. Examples: `save-im-request`, `update-im-request`, and the `*-indexer` topics for Elasticsearch.
2. **Persister YAML:**
   - Location: `src/main/resources/*-persister.yml`, or `src/main/resources/config/` for egov-hrms.
   - Find the mapping whose `fromTopic` matches the topic.
   - Check that the `jsonMaps` entries are in the same order as the `?` placeholders in its `query`, and that each `jsonPath` exists in the published payload.
3. **Migration:** the latest Flyway migration touching the table, in `src/main/resources/db/migration/main/`. im-services also has Java migrations in `src/main/java/db/migration/main/`. Check that the column exists with the expected name and type.
4. **Reading back:** the row mapper (`repository/rowmapper/`) and query builder (`repository/querybuilder/`).
5. **Indexer:** the mapping isn't in this repo; it's in the external config. If the DB row exists but search or Kibana doesn't show it, the problem is there.
6. **SQL** to check the row directly, e.g. `SELECT * FROM <table> WHERE id = '<id>';`.

Common causes:
- the `jsonMaps` order or a `jsonPath` is wrong;
- a column is missing from the migration;
- the topic name differs between `application.properties` and the persister;
- an error that only shows in the egov-persister logs.

## 7. Output

Use short sections in this order:
1. Ticket summary
2. Services
3. APIs
4. Workflow states
5. Postman requests / test cases
6. Data path checklist
7. Open questions for the ticket owner

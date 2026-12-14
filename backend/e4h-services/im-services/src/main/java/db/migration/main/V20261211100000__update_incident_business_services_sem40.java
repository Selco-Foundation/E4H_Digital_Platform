package db.migration.main;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Scanner;

/**
 * SEM 4.0 (#3372–#3382): updates the Incident_High/Medium/Low business services in egov-workflow-v2.
 *
 * <p>Applies {@code workflow/incident-sem40-bs-patch.json}, which is keyed by state and action codes
 * because uuids differ per environment. It adds the round, sent-back, updated-quotation and
 * RMS_DEVICE_REJECTED states and their actions, moves ASSIGN_NEW_VENDOR to the State SPOC, deactivates
 * RESUME on OUT_OF_WARRANTY_ON_HOLD (the persister upserts and never deletes) and corrects three SLAs
 * to 8-hour working days.
 *
 * <p>Idempotent: a state is created only when missing, and an action only when its state has no action
 * with the same code and target. A service already up to date is not updated again. Any failure throws,
 * so the migration is retried on the next deploy.
 *
 * <p>Tenants come from {@code IM_WORKFLOW_BS_TENANTS} (comma-separated, default {@code in}).
 * Restart egov-workflow-v2 afterwards: its update clears the business service cache before the persister
 * has saved the change, so a search in between can cache the old definition again.
 */
public class V20261211100000__update_incident_business_services_sem40 extends BaseJavaMigration {

  private static final Logger log = LoggerFactory.getLogger(V20261211100000__update_incident_business_services_sem40.class);

  private static final String PATCH_RESOURCE = "/workflow/incident-sem40-bs-patch.json";
  private static final String BUSINESS_SERVICES = "BusinessServices";
  private static final ObjectMapper mapper = new ObjectMapper();

  @Override
  public void migrate(Context context) throws Exception {
    String host = System.getenv("EGOV_WORKFLOW_HOST");
    if (host == null || host.isBlank()) {
      throw new IllegalStateException("EGOV_WORKFLOW_HOST environment variable is not set");
    }
    String baseUrl = host + "/egov-workflow-v2/egov-wf";
    String tenants = System.getenv().getOrDefault("IM_WORKFLOW_BS_TENANTS", "in");
    JsonNode patch = loadPatch();

    for (String tenantId : tenants.split(",")) {
      tenantId = tenantId.trim();
      if (tenantId.isEmpty()) continue;
      Iterator<Map.Entry<String, JsonNode>> services = patch.get("businessServices").fields();
      while (services.hasNext()) {
        Map.Entry<String, JsonNode> entry = services.next();
        ObjectNode bs = fetch(baseUrl, tenantId, entry.getKey());
        int changes = apply(bs, entry.getValue());
        if (changes == 0) {
          log.info("{} ({}) already up to date", entry.getKey(), tenantId);
          continue;
        }
        update(baseUrl, bs);
        log.info("{} ({}) updated: {} change(s)", entry.getKey(), tenantId, changes);
      }
    }
  }

  /** Applies the patch to a fetched business service in place. Returns the number of changes made. */
  static int apply(ObjectNode bs, JsonNode patch) {
    ArrayNode states = (ArrayNode) bs.get("states");
    String tenantId = bs.path("tenantId").asText();
    Map<String, ObjectNode> byCode = new HashMap<>();
    Map<String, String> codeByUuid = new HashMap<>();
    for (JsonNode s : states) {
      if (!s.path("state").isTextual()) continue; // the start state has a null code
      byCode.put(s.get("state").asText(), (ObjectNode) s);
      codeByUuid.put(s.path("uuid").asText(), s.get("state").asText());
    }
    int changes = 0;

    for (JsonNode ns : patch.path("newStates")) {
      String code = ns.get("state").asText();
      if (byCode.containsKey(code)) continue;
      ObjectNode state = ns.deepCopy();
      state.put("tenantId", tenantId);
      state.set("actions", mapper.createArrayNode());
      states.add(state);
      byCode.put(code, state);
      changes++;
    }

    for (JsonNode s : patch.path("setSla")) {
      ObjectNode state = requireState(byCode, s.get("state").asText());
      if (!state.path("sla").equals(s.get("sla"))) {
        state.set("sla", s.get("sla"));
        changes++;
      }
    }

    for (JsonNode a : patch.path("addActions")) {
      ObjectNode state = requireState(byCode, a.get("state").asText());
      requireState(byCode, a.get("nextState").asText());
      if (findAction(state, a, codeByUuid) != null) continue;
      ObjectNode action = mapper.createObjectNode();
      action.put("tenantId", tenantId);
      action.put("action", a.get("action").asText());
      action.put("nextState", a.get("nextState").asText()); // workflow resolves a state code to its uuid
      action.set("roles", a.get("roles").deepCopy());
      action.put("active", true);
      actions(state).add(action);
      changes++;
    }

    for (JsonNode a : patch.path("setRoles")) {
      ObjectNode action = requireAction(byCode, a, codeByUuid);
      if (!sameRoles(action.get("roles"), a.get("roles"))) {
        action.set("roles", a.get("roles").deepCopy());
        changes++;
      }
    }

    for (JsonNode a : patch.path("deactivate")) {
      ObjectNode state = requireState(byCode, a.get("state").asText());
      ObjectNode action = findAction(state, a, codeByUuid);
      if (action != null && action.path("active").asBoolean(true)) {
        action.put("active", false);
        changes++;
      }
    }
    return changes;
  }

  private static ObjectNode requireState(Map<String, ObjectNode> byCode, String code) {
    ObjectNode state = byCode.get(code);
    if (state == null) {
      throw new IllegalStateException("State " + code + " not found in the business service");
    }
    return state;
  }

  private static ObjectNode requireAction(Map<String, ObjectNode> byCode, JsonNode a, Map<String, String> codeByUuid) {
    ObjectNode action = findAction(requireState(byCode, a.get("state").asText()), a, codeByUuid);
    if (action == null) {
      throw new IllegalStateException("Action " + a.get("action").asText() + " from " + a.get("state").asText()
          + " to " + a.get("nextState").asText() + " not found");
    }
    return action;
  }

  /** The state's action with the patch entry's code and target, matched by target code or uuid. */
  private static ObjectNode findAction(ObjectNode state, JsonNode a, Map<String, String> codeByUuid) {
    String code = a.get("action").asText();
    String next = a.get("nextState").asText();
    for (JsonNode existing : actions(state)) {
      String target = existing.path("nextState").asText();
      if (code.equals(existing.path("action").asText()) && next.equals(codeByUuid.getOrDefault(target, target))) {
        return (ObjectNode) existing;
      }
    }
    return null;
  }

  private static ArrayNode actions(ObjectNode state) {
    if (!state.path("actions").isArray()) {
      state.set("actions", mapper.createArrayNode());
    }
    return (ArrayNode) state.get("actions");
  }

  private static boolean sameRoles(JsonNode a, JsonNode b) {
    List<String> x = new ArrayList<>();
    List<String> y = new ArrayList<>();
    a.forEach(r -> x.add(r.asText()));
    b.forEach(r -> y.add(r.asText()));
    x.sort(null);
    y.sort(null);
    return x.equals(y);
  }

  private JsonNode loadPatch() throws Exception {
    try (InputStream in = getClass().getResourceAsStream(PATCH_RESOURCE)) {
      if (in == null) {
        throw new IllegalStateException(PATCH_RESOURCE + " not found on the classpath");
      }
      return mapper.readTree(in);
    }
  }

  private ObjectNode fetch(String baseUrl, String tenantId, String name) throws Exception {
    String url = baseUrl + "/businessservice/_search?tenantId=" + URLEncoder.encode(tenantId, StandardCharsets.UTF_8)
        + "&businessServices=" + URLEncoder.encode(name, StandardCharsets.UTF_8);
    JsonNode services = post(url, requestInfo()).path(BUSINESS_SERVICES);
    if (!services.isArray() || services.isEmpty()) {
      throw new IllegalStateException("Business service " + name + " not found for tenant " + tenantId);
    }
    return (ObjectNode) services.get(0);
  }

  private void update(String baseUrl, ObjectNode bs) throws Exception {
    ObjectNode payload = requestInfo();
    payload.set(BUSINESS_SERVICES, mapper.createArrayNode().add(bs));
    JsonNode services = post(baseUrl + "/businessservice/_update", payload).path(BUSINESS_SERVICES);
    if (!services.isArray() || services.isEmpty()) {
      throw new IllegalStateException("Update of " + bs.path("businessService").asText() + " returned no BusinessServices");
    }
  }

  private ObjectNode requestInfo() {
    ObjectNode userInfo = mapper.createObjectNode();
    userInfo.put("uuid", "im-services-migration");
    userInfo.put("type", "SYSTEM");
    ObjectNode requestInfo = mapper.createObjectNode();
    requestInfo.put("apiId", "Rainmaker");
    requestInfo.put("ts", System.currentTimeMillis());
    requestInfo.put("msgId", "V20261211100000|en_IN");
    requestInfo.set("userInfo", userInfo);
    ObjectNode wrapper = mapper.createObjectNode();
    wrapper.set("RequestInfo", requestInfo);
    return wrapper;
  }

  private JsonNode post(String url, JsonNode body) throws Exception {
    HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
    try {
      con.setRequestMethod("POST");
      con.setRequestProperty("Content-Type", "application/json");
      con.setRequestProperty("Accept", "application/json");
      con.setConnectTimeout(10_000);
      con.setReadTimeout(30_000);
      con.setDoOutput(true);
      try (OutputStream os = con.getOutputStream()) {
        os.write(mapper.writeValueAsBytes(body));
      }
      int status = con.getResponseCode();
      InputStream stream = status >= 200 && status < 300 ? con.getInputStream() : con.getErrorStream();
      String response = "";
      if (stream != null) {
        try (Scanner scanner = new Scanner(stream, StandardCharsets.UTF_8)) {
          response = scanner.useDelimiter("\\A").hasNext() ? scanner.next() : "";
        }
      }
      if (status < 200 || status >= 300) {
        throw new IllegalStateException("HTTP " + status + " from " + url + ": " + response);
      }
      return mapper.readTree(response);
    } finally {
      con.disconnect();
    }
  }
}

package db.migration.main;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Applies the SEM 4.0 patch to the Incident_High definition deployed on dev (audit fields removed). */
class V20261211100000UpdateIncidentBusinessServicesSem40Test {

    private static final ObjectMapper mapper = new ObjectMapper();

    private ObjectNode bs;
    private JsonNode patch;

    @BeforeEach
    void setUp() throws Exception {
        bs = (ObjectNode) read("/workflow/incident-high-deployed.json");
        patch = read("/workflow/incident-sem40-bs-patch.json").get("businessServices").get("Incident_High");
    }

    @Test
    void addsStatesAndActionsAndIsIdempotent() {
        int changes = V20261211100000__update_incident_business_services_sem40.apply(bs, patch);

        assertEquals(12 + 32 + 1 + 1 + 3, changes);
        assertEquals(33, bs.get("states").size());
        assertEquals(71, activeActionCount());
        assertEquals(0, V20261211100000__update_incident_business_services_sem40.apply(bs, patch));
    }

    @Test
    void movesAssignNewVendorToSpocAndDeactivatesResume() {
        V20261211100000__update_incident_business_services_sem40.apply(bs, patch);

        JsonNode assignNewVendor = action("OUT_OF_SCOPE", "ASSIGN_NEW_VENDOR");
        assertEquals("[\"COMPLAINT_FACILITATOR_1\"]", assignNewVendor.get("roles").toString());
        assertFalse(action("OUT_OF_WARRANTY_ON_HOLD", "RESUME").get("active").asBoolean());
        assertEquals(432000000L, state("OUT_OF_SCOPE").get("sla").asLong());
        assertEquals(201600000L, state("PENDING_RESOLUTION_OUT_OF_SCOPE").get("sla").asLong());
        assertEquals(144000000L, state("RMS_DEVICE_PENDING_TECH_POC").get("sla").asLong());
    }

    @Test
    void newActionsTargetStateCodes() {
        V20261211100000__update_incident_business_services_sem40.apply(bs, patch);

        assertEquals("RMS_DEVICE_REJECTED", action("RMS_DEVICE_PENDING_TECH_POC", "DECLINE").get("nextState").asText());
        assertEquals("PENDINGFORASSIGNMENT_RMS_DEVICE", action("RMS_DEVICE_REJECTED", "REOPEN").get("nextState").asText());
        assertEquals("CLOSEDAFTERREJECTION", action("RMS_DEVICE_REJECTED", "CLOSE").get("nextState").asText());
        assertEquals("RESOLVED", action("PENDINGFORASSIGNMENT", "RESOLVE").get("nextState").asText());
        assertEquals("PENDING_RESOLUTION_SENT_BACK", action("OUT_OF_SCOPE", "OOS_SEND_BACK").get("nextState").asText());
        assertEquals("in", state("PENDING_RESOLUTION_SENT_BACK").get("tenantId").asText());
        assertEquals(4, state("PENDING_RESOLUTION_SENT_BACK").get("actions").size());
    }

    @Test
    void existingActionsKeepTheirUuidTargets() {
        String before = action("PENDINGFORASSIGNMENT", "ASSIGN").get("nextState").asText();

        V20261211100000__update_incident_business_services_sem40.apply(bs, patch);

        assertEquals(before, action("PENDINGFORASSIGNMENT", "ASSIGN").get("nextState").asText());
    }

    @Test
    void failsWhenAStateThePatchNeedsIsMissing() {
        ObjectNode broken = bs.deepCopy();
        com.fasterxml.jackson.databind.node.ArrayNode states = broken.withArray("states");
        for (int i = states.size() - 1; i >= 0; i--) {
            if ("OUT_OF_SCOPE".equals(states.get(i).path("state").asText())) states.remove(i);
        }

        assertThrows(IllegalStateException.class,
                () -> V20261211100000__update_incident_business_services_sem40.apply(broken, patch));
    }

    private long activeActionCount() {
        long n = 0;
        for (JsonNode s : bs.get("states")) {
            for (JsonNode a : s.path("actions")) {
                if (a.path("active").asBoolean(true)) n++;
            }
        }
        return n;
    }

    private JsonNode state(String code) {
        for (JsonNode s : bs.get("states")) {
            if (code.equals(s.path("state").asText())) return s;
        }
        throw new AssertionError("no state " + code);
    }

    private JsonNode action(String stateCode, String actionCode) {
        Map<String, JsonNode> byAction = new HashMap<>();
        for (JsonNode a : state(stateCode).path("actions")) {
            byAction.putIfAbsent(a.get("action").asText(), a);
        }
        JsonNode a = byAction.get(actionCode);
        assertNotNull(a, actionCode + " missing on " + stateCode);
        return a;
    }

    private static JsonNode read(String resource) throws Exception {
        try (InputStream in = V20261211100000UpdateIncidentBusinessServicesSem40Test.class.getResourceAsStream(resource)) {
            assertTrue(in != null, resource + " not on the classpath");
            return mapper.readTree(in);
        }
    }
}

package facility.util;

import com.fasterxml.jackson.databind.ObjectMapper;
import facility.web.models.Boundary;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** State, district and block for the facilities on a page of bulk-search results. */
@ExtendWith(MockitoExtension.class)
class FacilityRowBoundaryTest {

    private static String node(String code, String type, String... children) {
        return "{\"code\":\"" + code + "\",\"boundaryType\":\"" + type + "\",\"children\":["
                + String.join(",", children) + "]}";
    }

    private static String tree(String... roots) {
        return "{\"TenantBoundary\":[{\"boundary\":[" + String.join(",", roots) + "]}]}";
    }

    /** What boundary-service returns for facility codes asked with their parents: rooted at the Country. */
    private static final String WITH_PARENTS = tree(
            node("India", "Country",
                    node("India_KA", "State",
                            node("India_KA_BLR", "District",
                                    node("India_KA_BLR_ANK", "Block",
                                            node("India_KA_BLR_ANK_FAC/1", "Facility"),
                                            node("India_KA_BLR_ANK_FAC/2", "Facility")))),
                    node("India_OD", "State",
                            node("India_OD_PUR", "District",
                                    node("India_OD_PUR_PUR", "Block",
                                            node("India_OD_PUR_PUR_FAC/3", "Facility"))))));

    @Mock
    private RestTemplate restTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private BoundaryUtil boundaryUtil;

    @BeforeEach
    void setUp() {
        boundaryUtil = new BoundaryUtil();
        ReflectionTestUtils.setField(boundaryUtil, "restTemplate", restTemplate);
        ReflectionTestUtils.setField(boundaryUtil, "objectMapper", objectMapper);
        ReflectionTestUtils.setField(boundaryUtil, "boundaryHost", "http://boundary");
        ReflectionTestUtils.setField(boundaryUtil, "boundaryV2Url", "/boundary-relationships/v2/_search");
        ReflectionTestUtils.setField(boundaryUtil, "boundaryHierarchyType", "SELCO");
    }

    @Test
    @DisplayName("a tree rooted at the Country gives each facility its own state, district and block")
    void readsLevelsByTypeWhateverTheRoot() throws Exception {
        Map<String, Boundary> map = BoundaryUtil.boundariesOfFacilities(WITH_PARENTS);

        assertEquals(3, map.size());
        Boundary first = map.get("India_KA_BLR_ANK_FAC/1");
        assertEquals(Arrays.asList("India_KA", "India_KA_BLR", "India_KA_BLR_ANK"),
                Arrays.asList(first.getState(), first.getDistrict(), first.getBlock()));
        Boundary third = map.get("India_OD_PUR_PUR_FAC/3");
        assertEquals("India_OD", third.getState(), "a sibling state does not leak into the next branch");
    }

    @Test
    @DisplayName("the old state-first parsing reads the Country-rooted tree one level off")
    void theStateFirstParserMisreadsACountryRoot() throws Exception {
        Map<String, Boundary> old = BoundaryUtil.extractBlockToDistrictMapping(WITH_PARENTS);
        assertTrue(old.isEmpty(), "why the row lookup needed its own parser: " + old);
    }

    @Test
    @DisplayName("facility codes are asked for with their parents, so the levels above them come back")
    @SuppressWarnings("unchecked")
    void asksWithParents() throws Exception {
        when(restTemplate.postForObject(anyString(), any(), eq(Map.class)))
                .thenReturn(objectMapper.readValue(WITH_PARENTS, Map.class));

        Map<String, Boundary> map = boundaryUtil.getBoundaryMapForFacilityCodes(
                List.of("India_KA_BLR_ANK_FAC/1", "India_OD_PUR_PUR_FAC/3"));

        ArgumentCaptor<Object> request = ArgumentCaptor.forClass(Object.class);
        verify(restTemplate).postForObject(anyString(), request.capture(), eq(Map.class));
        String sent = objectMapper.writeValueAsString(request.getValue());
        assertTrue(sent.contains("\"includeParents\":true"), sent);
        assertTrue(sent.contains("\"includeChildren\":false"), sent);
        assertEquals("India_KA_BLR_ANK", map.get("India_KA_BLR_ANK_FAC/1").getBlock());
    }
}

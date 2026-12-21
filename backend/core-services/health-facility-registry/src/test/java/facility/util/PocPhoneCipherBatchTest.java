package facility.util;

import facility.config.Configuration;
import facility.web.models.DecryptionRequest;
import facility.web.models.EncryptObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** One egov-enc-service call for a page of POC mobile numbers. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PocPhoneCipherBatchTest {

    @Mock
    private EncryptionDecryptionUtil encryptionDecryptionUtil;

    private PocPhoneCipher cipher;

    @BeforeEach
    void setUp() {
        cipher = new PocPhoneCipher(encryptionDecryptionUtil, new Configuration());
    }

    private static Map<String, EncryptObject> user(String mobile) {
        return Map.of("userObject", EncryptObject.builder().mobileNumber(mobile).build());
    }

    /** Decrypts "<key>|<number>" to "<number>", as the service would, in request order. */
    @SuppressWarnings("unchecked")
    private void serviceDecryptsInOrder() {
        when(encryptionDecryptionUtil.decryptObject(any())).thenAnswer(call -> {
            DecryptionRequest request = call.getArgument(0);
            return request.getDecryptionRequests().stream()
                    .map(o -> ((Map<String, EncryptObject>) o).get("userObject").getMobileNumber())
                    .map(v -> user(v.substring(v.indexOf('|') + 1)))
                    .collect(Collectors.toList());
        });
    }

    @Test
    @DisplayName("encrypted values are decrypted in one call; blank and plaintext ones pass through in place")
    void oneCallInOrder() {
        serviceDecryptsInOrder();

        List<String> result = cipher.decryptAll(Arrays.asList("1|9000000001", null, "9876543210", "", "1|9000000002"));

        assertEquals(Arrays.asList("9000000001", null, "9876543210", "", "9000000002"), result);
        ArgumentCaptor<DecryptionRequest> sent = ArgumentCaptor.forClass(DecryptionRequest.class);
        verify(encryptionDecryptionUtil, times(1)).decryptObject(sent.capture());
        assertEquals(2, sent.getValue().getDecryptionRequests().size(), "only the encrypted values are sent");
    }

    @Test
    @DisplayName("nothing encrypted means no call at all")
    void nothingToDecrypt() {
        assertEquals(Arrays.asList("9876543210", null), cipher.decryptAll(Arrays.asList("9876543210", null)));
        verifyNoInteractions(encryptionDecryptionUtil);
    }

    @Test
    @DisplayName("a failed batch falls back to one call per value, so one bad value costs only itself")
    @SuppressWarnings("unchecked")
    void failedBatchFallsBackPerValue() {
        when(encryptionDecryptionUtil.decryptObject(any())).thenAnswer(call -> {
            List<Object> requests = ((DecryptionRequest) call.getArgument(0)).getDecryptionRequests();
            if (requests.size() > 1) {
                throw new RuntimeException("1|bad: Invalid Ciphertext");
            }
            String v = ((Map<String, EncryptObject>) requests.get(0)).get("userObject").getMobileNumber();
            if (v.endsWith("bad")) {
                throw new RuntimeException("Invalid Ciphertext");
            }
            return new ArrayList<>(List.of(user(v.substring(v.indexOf('|') + 1))));
        });

        List<String> result = cipher.decryptAll(Arrays.asList("1|9000000001", "1|bad", "1|9000000003"));

        assertEquals(Arrays.asList("9000000001", "1|bad", "9000000003"), result);
        verify(encryptionDecryptionUtil, times(4)).decryptObject(any());
    }
}

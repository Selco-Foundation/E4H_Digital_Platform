package org.egov.translation.web.controllers;

import lombok.RequiredArgsConstructor;
import org.egov.translation.service.TranslationService;
import org.egov.translation.web.models.TranslationRequest;
import org.egov.translation.web.models.TranslationResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1")
@RequiredArgsConstructor
public class TranslationController {

    private final TranslationService translationService;

    /** Suggests translations of English messages into one language. Saves nothing. */
    @PostMapping("/_translate")
    public ResponseEntity<TranslationResponse> translate(@RequestBody TranslationRequest request) {
        return ResponseEntity.ok(translationService.translate(request));
    }
}

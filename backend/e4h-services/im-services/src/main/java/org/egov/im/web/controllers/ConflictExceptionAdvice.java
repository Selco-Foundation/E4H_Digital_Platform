package org.egov.im.web.controllers;

import lombok.extern.slf4j.Slf4j;
import org.egov.im.web.models.ActionConflictException;
import org.egov.tracer.model.Error;
import org.egov.tracer.model.ErrorRes;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Collections;

/**
 * Answers {@link ActionConflictException} with HTTP 409. Tracer's ExceptionAdvise turns every
 * CustomException into a 400, so this runs first; the body keeps tracer's {@code Errors[{code, message}]}
 * shape.
 */
@Slf4j
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ConflictExceptionAdvice {

    @ExceptionHandler(ActionConflictException.class)
    public ResponseEntity<ErrorRes> conflict(ActionConflictException e) {
        log.info("Refusing a stale action: {} {}", e.getCode(), e.getMessage());
        Error error = new Error();
        error.setCode(e.getCode());
        error.setMessage(e.getMessage());
        ErrorRes body = new ErrorRes();
        body.setErrors(Collections.singletonList(error));
        return new ResponseEntity<>(body, HttpStatus.CONFLICT);
    }
}

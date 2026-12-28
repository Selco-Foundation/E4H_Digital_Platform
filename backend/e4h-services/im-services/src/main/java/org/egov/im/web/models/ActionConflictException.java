package org.egov.im.web.models;

import org.egov.tracer.model.CustomException;

/**
 * The ticket was reassigned, closed or actioned by someone else since the caller loaded it (#3372–#3382,
 * Q-1). Answered with HTTP 409 by {@code ConflictExceptionAdvice}, so clients can tell it apart from a
 * validation error and reload the ticket.
 */
public class ActionConflictException extends CustomException {

    public ActionConflictException(String code, String message) {
        super(code, message);
    }
}

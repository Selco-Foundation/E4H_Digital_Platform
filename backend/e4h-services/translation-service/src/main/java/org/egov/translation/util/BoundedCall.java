package org.egov.translation.util;

import org.springframework.web.client.ResourceAccessException;

import java.time.Duration;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;

/**
 * Runs an HTTP call with a limit on the whole exchange. The client's read timeout covers only the wait for the response
 * headers, so a server that sends the headers and then stalls the body would block the caller until it closes the
 * connection. When the limit is reached the call is interrupted, which stops the body read, and the caller gets a
 * ResourceAccessException like any other timeout.
 */
public final class BoundedCall {

    private static final ExecutorService EXECUTOR = Executors.newCachedThreadPool(work -> {
        Thread thread = new Thread(work, "translation-http");
        thread.setDaemon(true);
        return thread;
    });

    private BoundedCall() {
    }

    /** @param limit for the whole call; zero or less means no limit, as for the client's own timeouts */
    public static <T> T call(Supplier<T> work, Duration limit) {
        if (limit.isZero() || limit.isNegative()) {
            return work.get();
        }
        Future<T> future = EXECUTOR.submit(work::get);
        try {
            return future.get(Math.max(1, limit.toMillis()), TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            future.cancel(true);
            throw new ResourceAccessException("No complete answer within " + limit.toMillis() + " ms");
        } catch (InterruptedException e) {
            future.cancel(true);
            Thread.currentThread().interrupt();
            throw new ResourceAccessException("Interrupted while waiting for the answer");
        } catch (ExecutionException e) {
            Throwable cause = e.getCause();
            if (cause instanceof RuntimeException runtime) {
                throw runtime;
            }
            if (cause instanceof Error error) {
                throw error;
            }
            throw new IllegalStateException(cause);
        }
    }
}

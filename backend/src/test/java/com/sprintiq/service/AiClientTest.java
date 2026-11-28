package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;

import com.sprintiq.exception.ApiException;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class AiClientTest {
    @Test void unconfiguredServiceFailsClearlyInsteadOfFakingAnswers() {
        AiClient c = new AiClient("http://localhost:1", "");
        ApiException e = assertThrows(ApiException.class, () -> c.post("/v1/project/risks", Map.of()));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatus());
    }

    @Test void unreachableServiceIsReportedAs503() {
        AiClient c = new AiClient("http://127.0.0.1:1", "x".repeat(40));
        ApiException e = assertThrows(ApiException.class, () -> c.post("/v1/project/risks", Map.of()));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatus());
    }
}

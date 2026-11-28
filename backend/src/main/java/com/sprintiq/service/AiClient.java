package com.sprintiq.service;

import com.sprintiq.exception.ApiException;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Calls the internal FastAPI service with a shared-secret header. Browsers never talk to the AI service directly. */
@Service
public class AiClient {
    private static final Logger log = LoggerFactory.getLogger(AiClient.class);
    private final RestClient http;
    private final boolean configured;

    public AiClient(@Value("${app.ai.base-url:http://localhost:8000}") String baseUrl,
                    @Value("${app.ai.token:}") String token) {
        this.configured = token != null && token.length() >= 32;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(10000);
        this.http = RestClient.builder().baseUrl(baseUrl).requestFactory(factory)
                .defaultHeader("X-Internal-Token", token == null ? "" : token).build();
    }

    public Map<String, Object> post(String path, Object body) {
        if (!configured) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The AI service is not configured on this server.");
        }
        try {
            return http.post().uri(path).contentType(MediaType.APPLICATION_JSON).body(body)
                    .retrieve().body(new ParameterizedTypeReference<Map<String, Object>>() {});
        } catch (RestClientException e) {
            log.warn("AI service call to {} failed: {}", path, e.getClass().getSimpleName());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The AI service is currently unavailable.");
        }
    }
}

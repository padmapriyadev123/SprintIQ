package com.sprintiq.entity;

import java.time.Instant;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** Audit trail of AI outputs so predictions can later be compared with what actually happened. */
@Getter
@Setter
@Document(collection = "ai_predictions")
@CompoundIndex(name = "project_type_created", def = "{'projectId': 1, 'type': 1, 'createdAt': -1}")
public class AiPrediction {
    @Id
    private String id;
    private String projectId;
    private String sprintId;
    private String type;
    private Map<String, Object> result;
    private String requestedBy;
    private Instant createdAt = Instant.now();
}

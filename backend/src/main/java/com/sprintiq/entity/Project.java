package com.sprintiq.entity;

import com.fasterxml.jackson.annotation.JsonAnyGetter;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Ownership/membership fields are READ_ONLY on input: they can only be changed by the server
 * (create sets the owner from the authenticated user; /members endpoint manages membership).
 * Unknown UI fields are preserved in {@code extra} so the existing frontend keeps working.
 */
@Getter
@Setter
@Document(collection = "projects")
public class Project {
    @Id
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String id;
    private String name;
    private String key;
    private String description;
    private String status;
    @Indexed
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String ownerId;
    @Indexed
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String ownerEmail;
    @Indexed
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private List<String> memberIds = new ArrayList<>();
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private LocalDateTime createdAt = LocalDateTime.now();

    @JsonIgnore
    private Map<String, Object> extra = new LinkedHashMap<>();

    @JsonAnyGetter
    public Map<String, Object> any() { return extra; }

    @JsonAnySetter
    public void putExtra(String k, Object v) { ExtraFields.put(extra, k, v); }
}

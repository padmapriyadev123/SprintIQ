package com.sprintiq.entity;

import java.util.Map;
import java.util.Set;

/** Guards the free-form "extra" maps against Mongo operator/field injection and reserved-key overwrites. */
final class ExtraFields {
    private static final Set<String> RESERVED = Set.of("id", "_id", "createdBy", "createdAt", "updatedAt",
            "ownerId", "ownerEmail", "memberIds", "_class", "extra");

    private ExtraFields() {}

    static void put(Map<String, Object> target, String key, Object value) {
        if (key == null || key.isBlank() || key.length() > 64 || key.startsWith("$") || key.contains(".")
                || RESERVED.contains(key)) {
            return; // silently dropped
        }
        if (value instanceof Map || (value instanceof String s && s.length() > 20_000)) {
            return; // keep extras flat & bounded
        }
        target.put(key, value);
    }
}

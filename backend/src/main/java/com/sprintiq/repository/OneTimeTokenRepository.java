package com.sprintiq.repository;

import com.sprintiq.entity.OneTimeToken;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface OneTimeTokenRepository extends MongoRepository<OneTimeToken, String> {
    void deleteByUserIdAndTypeAndUsedAtIsNull(String userId, OneTimeToken.Type type);
}

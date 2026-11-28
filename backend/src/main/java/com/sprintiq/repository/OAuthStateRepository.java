package com.sprintiq.repository;

import com.sprintiq.entity.OAuthState;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface OAuthStateRepository extends MongoRepository<OAuthState, String> {}

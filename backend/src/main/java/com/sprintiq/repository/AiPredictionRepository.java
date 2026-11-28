package com.sprintiq.repository;

import com.sprintiq.entity.AiPrediction;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface AiPredictionRepository extends MongoRepository<AiPrediction, String> {}

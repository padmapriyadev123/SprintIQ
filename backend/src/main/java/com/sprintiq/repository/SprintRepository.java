package com.sprintiq.repository;

import com.sprintiq.entity.Sprint;
import java.util.Collection;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface SprintRepository extends MongoRepository<Sprint, String> {
    List<Sprint> findByProjectIdIn(Collection<String> projectIds);
    void deleteByProjectId(String projectId);
}

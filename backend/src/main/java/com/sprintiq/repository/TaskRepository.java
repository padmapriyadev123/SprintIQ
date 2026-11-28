package com.sprintiq.repository;

import com.sprintiq.entity.Task;
import java.util.Collection;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface TaskRepository extends MongoRepository<Task, String> {
    List<Task> findByProjectId(String projectId);
    List<Task> findByProjectIdIn(Collection<String> projectIds);
    void deleteByProjectId(String projectId);
}

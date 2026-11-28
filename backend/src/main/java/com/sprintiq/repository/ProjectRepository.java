package com.sprintiq.repository;

import com.sprintiq.entity.Project;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

public interface ProjectRepository extends MongoRepository<Project, String> {
    List<Project> findByOwnerEmail(String email);

    @Query("{ 'ownerId': ?0 }")
    List<Project> findOwnedBy(String userId);

    @Query("{ 'memberIds': ?0 }")
    List<Project> findByMember(String userId);
}

package com.sprintiq.repository;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface UserRepository extends MongoRepository<User, String> {
    Optional<User> findByEmail(String email);
    Optional<User> findByGoogleSub(String googleSub);
    boolean existsByEmail(String email);
    boolean existsByRole(Role role);
    long countByRoleAndAccountStatus(Role role, AccountStatus status);
    List<User> findByEmailIn(Collection<String> emails);
    List<User> findByIdIn(Collection<String> ids);
}

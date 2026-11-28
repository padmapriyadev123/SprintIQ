package com.sprintiq.controller;

import com.sprintiq.entity.Sprint;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.SprintRepository;
import com.sprintiq.security.UserPrincipal;
import com.sprintiq.service.AccessControlService;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sprints")
public class SprintController {
    private final SprintRepository repo;
    private final AccessControlService access;

    public SprintController(SprintRepository repo, AccessControlService access) {
        this.repo = repo;
        this.access = access;
    }

    /** Every member can view sprints of their projects. */
    @GetMapping
    public List<Sprint> all(@AuthenticationPrincipal UserPrincipal p) {
        if (p.isAdmin()) return repo.findAll();
        return repo.findByProjectIdIn(access.visibleProjectIds(p));
    }

    /** Sprint management: ADMIN and SCRUM_MASTER (members of the project). */
    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','SCRUM_MASTER')")
    public ResponseEntity<Sprint> create(@RequestBody Sprint sprint, @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, sprint.getProjectId());
        if (sprint.getName() == null || sprint.getName().isBlank() || sprint.getName().length() > 150) {
            throw ApiException.fieldError("name", "Sprint name is required (max 150 characters).");
        }
        sprint.setId(null);
        sprint.setCreatedBy(p.getId());
        sprint.setCreatedAt(Instant.now());
        return ResponseEntity.status(HttpStatus.CREATED).body(repo.save(sprint));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','SCRUM_MASTER')")
    public ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal UserPrincipal p) {
        Sprint s = repo.findById(id).orElseThrow(() -> ApiException.notFound("Sprint not found."));
        if (s.getProjectId() == null) {
            if (!p.isAdmin()) throw ApiException.forbidden("You do not have access to this sprint.");
        } else {
            access.requireMember(p, s.getProjectId());
        }
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}

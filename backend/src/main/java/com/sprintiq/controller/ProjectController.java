package com.sprintiq.controller;

import com.sprintiq.dto.AuthDtos.UserResponse;
import com.sprintiq.entity.Project;
import com.sprintiq.entity.Task;
import com.sprintiq.entity.User;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.ProjectRepository;
import com.sprintiq.repository.SprintRepository;
import com.sprintiq.repository.TaskRepository;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.security.UserPrincipal;
import com.sprintiq.service.AccessControlService;
import com.sprintiq.service.AuthService;
import com.sprintiq.service.TaskService;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    public record MembersRequest(@NotNull List<String> emails) {}

    private final ProjectRepository projects;
    private final TaskRepository taskRepo;
    private final SprintRepository sprintRepo;
    private final UserRepository users;
    private final AccessControlService access;
    private final TaskService taskService;

    public ProjectController(ProjectRepository projects, TaskRepository taskRepo, SprintRepository sprintRepo,
                             UserRepository users, AccessControlService access, TaskService taskService) {
        this.projects = projects; this.taskRepo = taskRepo; this.sprintRepo = sprintRepo;
        this.users = users; this.access = access; this.taskService = taskService;
    }

    /** Only projects the caller owns / belongs to (all projects for ADMIN). The old ?email= filter is ignored. */
    @GetMapping
    public List<Project> all(@AuthenticationPrincipal UserPrincipal p) { return access.visibleProjects(p); }

    @GetMapping("/{id}")
    public Project one(@PathVariable String id, @AuthenticationPrincipal UserPrincipal p) { return access.requireMember(p, id); }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PRODUCT_OWNER')")
    public ResponseEntity<Project> create(@RequestBody Project in, @AuthenticationPrincipal UserPrincipal p) {
        if (in.getName() == null || in.getName().isBlank() || in.getName().length() > 150) {
            throw ApiException.fieldError("name", "Project name is required (max 150 characters).");
        }
        in.setId(null);
        in.setOwnerId(p.getId());                 // owner comes from the authenticated user, never from the request
        in.setOwnerEmail(p.getEmail());
        in.setMemberIds(new ArrayList<>(List.of(p.getId())));
        in.setCreatedAt(LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.CREATED).body(projects.save(in));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PRODUCT_OWNER')")
    public Project update(@PathVariable String id, @RequestBody Project in, @AuthenticationPrincipal UserPrincipal p) {
        Project existing = access.requireManager(p, id);
        if (in.getName() == null || in.getName().isBlank() || in.getName().length() > 150) {
            throw ApiException.fieldError("name", "Project name is required (max 150 characters).");
        }
        existing.setName(in.getName().trim());
        existing.setKey(in.getKey());
        existing.setDescription(in.getDescription());
        existing.setStatus(in.getStatus());
        existing.any().putAll(in.any());
        return projects.save(existing);           // ownerId / memberIds / createdAt are untouched
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PRODUCT_OWNER')")
    public ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal UserPrincipal p) {
        access.requireManager(p, id);
        taskRepo.deleteByProjectId(id);           // no orphaned tasks/sprints that nobody (but admins) could reach
        sprintRepo.deleteByProjectId(id);
        projects.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------------- membership
    @GetMapping("/{id}/members")
    public List<UserResponse> members(@PathVariable String id, @AuthenticationPrincipal UserPrincipal p) {
        Project pr = access.requireMember(p, id);
        Set<String> ids = new LinkedHashSet<>(pr.getMemberIds());
        if (pr.getOwnerId() != null) ids.add(pr.getOwnerId());
        return users.findByIdIn(ids).stream().map(UserResponse::from).toList();
    }

    /** Replaces the member list (owner is always kept). Only registered, active users can be added. */
    @PutMapping("/{id}/members")
    @PreAuthorize("hasAnyRole('ADMIN','PRODUCT_OWNER')")
    public List<UserResponse> setMembers(@PathVariable String id, @RequestBody MembersRequest req, @AuthenticationPrincipal UserPrincipal p) {
        Project pr = access.requireManager(p, id);
        List<String> emails = req.emails().stream().map(AuthService::normalizeEmail).filter(e -> !e.isEmpty()).distinct().toList();
        List<User> found = users.findByEmailIn(emails);
        if (found.size() != emails.size()) throw ApiException.badRequest("One or more emails do not belong to a registered user.");
        Set<String> ids = new LinkedHashSet<>();
        if (pr.getOwnerId() != null) ids.add(pr.getOwnerId());
        found.forEach(u -> ids.add(u.getId()));
        pr.setMemberIds(new ArrayList<>(ids));
        projects.save(pr);
        return users.findByIdIn(ids).stream().map(UserResponse::from).toList();
    }

    // ---------------------------------------------------------------- legacy task routes (kept for compatibility)
    @GetMapping("/{projectId}/tasks")
    public List<Task> getTasks(@PathVariable String projectId, @AuthenticationPrincipal UserPrincipal p) {
        return taskService.listForProject(p, projectId);
    }

    @PostMapping("/{projectId}/tasks")
    public Task addTask(@PathVariable String projectId, @RequestBody Task t, @AuthenticationPrincipal UserPrincipal p) {
        t.setProjectId(projectId);
        return taskService.create(p, t);
    }

    @PutMapping("/tasks/{taskId}")
    public Task updateStatus(@PathVariable String taskId, @RequestBody Task update, @AuthenticationPrincipal UserPrincipal p) {
        return taskService.update(p, taskId, update);
    }
}

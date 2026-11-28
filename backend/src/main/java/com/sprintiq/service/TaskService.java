package com.sprintiq.service;

import com.sprintiq.entity.Role;
import com.sprintiq.entity.Sprint;
import com.sprintiq.entity.Task;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.SprintRepository;
import com.sprintiq.repository.TaskRepository;
import com.sprintiq.security.UserPrincipal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * Task rules (all enforced server-side, project membership always checked first):
 *  - ADMIN / PRODUCT_OWNER / SCRUM_MASTER: create, edit and delete tasks in projects they belong to.
 *  - DEVELOPER: create tasks; edit only tasks assigned to them or unassigned; cannot reassign or delete.
 *  - TESTER: may change the status of tasks (testing workflow) only; cannot create, reassign or delete.
 */
@Service
public class TaskService {
    static final Set<String> STATUSES = Set.of("TODO", "IN_PROGRESS", "IN_REVIEW", "TESTING", "DONE");

    private final TaskRepository tasks;
    private final SprintRepository sprints;
    private final AccessControlService access;

    public TaskService(TaskRepository tasks, SprintRepository sprints, AccessControlService access) {
        this.tasks = tasks; this.sprints = sprints; this.access = access;
    }

    public List<Task> listVisible(UserPrincipal p) {
        if (p.isAdmin()) return tasks.findAll();
        return tasks.findByProjectIdIn(access.visibleProjectIds(p));
    }

    public List<Task> listForProject(UserPrincipal p, String projectId) {
        access.requireMember(p, projectId);
        return tasks.findByProjectId(projectId);
    }

    public Task get(UserPrincipal p, String id) {
        Task t = require(id);
        access.requireMember(p, t.getProjectId());
        return t;
    }

    public Task create(UserPrincipal p, Task in) {
        if (p.getRole() == Role.TESTER) throw ApiException.forbidden("Testers cannot create tasks.");
        access.requireMember(p, in.getProjectId());
        if (in.getTitle() == null || in.getTitle().isBlank()) throw ApiException.fieldError("title", "Task title is required.");
        if (in.getTitle().length() > 300) throw ApiException.fieldError("title", "Task title is too long.");
        String status = in.getStatus() == null ? "TODO" : in.getStatus();
        validateStatus(status);
        validateSprint(in.getSprintId(), in.getProjectId());
        in.setId(null);
        in.setStatus(status);
        in.setCreatedBy(p.getId());
        in.setCreatedAt(Instant.now());
        in.setUpdatedAt(in.getCreatedAt());
        return tasks.save(in);
    }

    public Task update(UserPrincipal p, String id, Task in) {
        Task t = require(id);
        access.requireMember(p, t.getProjectId());
        if (in.getProjectId() != null && !in.getProjectId().equals(t.getProjectId())) {
            throw ApiException.badRequest("A task cannot be moved to a different project.");
        }
        switch (p.getRole()) {
            case TESTER -> {
                if (in.getStatus() != null) { validateStatus(in.getStatus()); t.setStatus(in.getStatus()); }
            }
            case DEVELOPER -> {
                if (!canWorkOn(p, t)) throw ApiException.forbidden("You can only update tasks assigned to you.");
                applyFields(t, in, false);
            }
            default -> applyFields(t, in, true);
        }
        t.setUpdatedAt(Instant.now());
        return tasks.save(t);
    }

    public void delete(UserPrincipal p, String id) {
        if (p.getRole() == Role.DEVELOPER || p.getRole() == Role.TESTER) throw ApiException.forbidden("You cannot delete tasks.");
        Task t = require(id);
        access.requireMember(p, t.getProjectId());
        tasks.deleteById(id);
    }

    // ---------------------------------------------------------------- helpers
    private void applyFields(Task t, Task in, boolean mayReassign) {
        if (in.getTitle() != null) {
            if (in.getTitle().isBlank() || in.getTitle().length() > 300) throw ApiException.fieldError("title", "Task title must be 1-300 characters.");
            t.setTitle(in.getTitle().trim());
        }
        if (in.getStatus() != null) { validateStatus(in.getStatus()); t.setStatus(in.getStatus()); }
        if (mayReassign) { t.setAssignee(in.getAssignee()); t.setAssigneeEmail(in.getAssigneeEmail()); }
        t.setStoryPoints(in.getStoryPoints());
        if (in.getSprintId() != null && !in.getSprintId().isBlank()) validateSprint(in.getSprintId(), t.getProjectId());
        t.setSprintId(in.getSprintId() == null || in.getSprintId().isBlank() ? null : in.getSprintId());
        if (in.getPriority() != null) t.setPriority(in.getPriority());
        t.setDescription(in.getDescription());
        t.setDueDate(in.getDueDate());
        if (in.getIssueType() != null) t.setIssueType(in.getIssueType());
        t.getExtra().putAll(in.getExtra());
    }

    private boolean canWorkOn(UserPrincipal p, Task t) {
        String a = t.getAssignee();
        boolean unassigned = (a == null || a.isBlank()) && (t.getAssigneeEmail() == null || t.getAssigneeEmail().isBlank());
        if (unassigned) return true;
        return (a != null && (a.equalsIgnoreCase(p.getFullName()) || a.equalsIgnoreCase(p.getEmail())))
                || (t.getAssigneeEmail() != null && t.getAssigneeEmail().equalsIgnoreCase(p.getEmail()));
    }

    private void validateStatus(String s) {
        if (!STATUSES.contains(s)) throw ApiException.fieldError("status", "Invalid task status.");
    }

    private void validateSprint(String sprintId, String projectId) {
        if (sprintId == null || sprintId.isBlank()) return;
        Sprint s = sprints.findById(sprintId).orElseThrow(() -> ApiException.fieldError("sprintId", "Sprint not found."));
        if (!projectId.equals(s.getProjectId())) throw ApiException.fieldError("sprintId", "Sprint belongs to a different project.");
    }

    private Task require(String id) { return tasks.findById(id).orElseThrow(() -> ApiException.notFound("Task not found.")); }
}

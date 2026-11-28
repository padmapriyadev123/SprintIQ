package com.sprintiq.service;

import com.sprintiq.entity.Project;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.ProjectRepository;
import com.sprintiq.security.UserPrincipal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Resource-level authorization (who may see / manage which project). Role checks live on the endpoints
 * via @PreAuthorize; this class answers the "is this YOUR project" question from database state only.
 */
@Service
public class AccessControlService {
    private final ProjectRepository projects;

    public AccessControlService(ProjectRepository projects) { this.projects = projects; }

    public boolean isMember(UserPrincipal p, Project pr) {
        if (p.isAdmin()) return true;
        if (p.getId().equals(pr.getOwnerId())) return true;
        if (pr.getMemberIds() != null && pr.getMemberIds().contains(p.getId())) return true;
        // legacy projects created before ownerId existed
        return pr.getOwnerId() == null && pr.getOwnerEmail() != null && pr.getOwnerEmail().equalsIgnoreCase(p.getEmail());
    }

    public boolean canManage(UserPrincipal p, Project pr) {
        if (p.isAdmin()) return true;
        if (p.getId().equals(pr.getOwnerId())) return true;
        return pr.getOwnerId() == null && pr.getOwnerEmail() != null && pr.getOwnerEmail().equalsIgnoreCase(p.getEmail());
    }

    public Project requireProject(String id) {
        return projects.findById(id).orElseThrow(() -> ApiException.notFound("Project not found."));
    }

    public Project requireMember(UserPrincipal p, String projectId) {
        if (projectId == null || projectId.isBlank()) throw ApiException.badRequest("A project is required.");
        Project pr = requireProject(projectId);
        if (!isMember(p, pr)) throw ApiException.forbidden("You do not have access to this project.");
        return pr;
    }

    public Project requireManager(UserPrincipal p, String projectId) {
        Project pr = requireProject(projectId);
        if (!isMember(p, pr)) throw ApiException.forbidden("You do not have access to this project.");
        if (!canManage(p, pr)) throw ApiException.forbidden("Only the project owner or an administrator can do this.");
        return pr;
    }

    public List<Project> visibleProjects(UserPrincipal p) {
        if (p.isAdmin()) return projects.findAll();
        Map<String, Project> byId = new LinkedHashMap<>();
        projects.findOwnedBy(p.getId()).forEach(x -> byId.put(x.getId(), x));
        projects.findByMember(p.getId()).forEach(x -> byId.put(x.getId(), x));
        projects.findByOwnerEmail(p.getEmail()).stream().filter(x -> x.getOwnerId() == null)
                .forEach(x -> byId.put(x.getId(), x));
        return List.copyOf(byId.values());
    }

    public Set<String> visibleProjectIds(UserPrincipal p) {
        return visibleProjects(p).stream().map(Project::getId).collect(Collectors.toSet());
    }
}

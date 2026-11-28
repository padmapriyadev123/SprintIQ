package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.sprintiq.entity.Project;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.Task;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.ProjectRepository;
import com.sprintiq.repository.SprintRepository;
import com.sprintiq.repository.TaskRepository;
import com.sprintiq.security.UserPrincipal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class TaskServiceTest {
    TaskRepository tasks = mock(TaskRepository.class);
    SprintRepository sprints = mock(SprintRepository.class);
    ProjectRepository projects = mock(ProjectRepository.class);
    TaskService svc;

    UserPrincipal admin = p("admin", Role.ADMIN, "Ada");
    UserPrincipal po = p("po", Role.PRODUCT_OWNER, "Pat");
    UserPrincipal dev = p("dev", Role.DEVELOPER, "Dev One");
    UserPrincipal tester = p("tst", Role.TESTER, "Tess");
    UserPrincipal outsider = p("out", Role.DEVELOPER, "Out Sider");

    static UserPrincipal p(String id, Role r, String name) { return new UserPrincipal(id, id + "@x.com", name, r, "h", true, true); }

    @BeforeEach void setUp() {
        Project pr = new Project();
        pr.setId("P1"); pr.setOwnerId("po");
        pr.setMemberIds(new ArrayList<>(List.of("po", "dev", "tst")));
        when(projects.findById("P1")).thenReturn(Optional.of(pr));
        when(tasks.save(any(Task.class))).thenAnswer(i -> i.getArgument(0));
        svc = new TaskService(tasks, sprints, new AccessControlService(projects));
    }

    private Task task(String assignee) {
        Task t = new Task(); t.setId("T1"); t.setProjectId("P1"); t.setTitle("x"); t.setStatus("TODO"); t.setAssignee(assignee);
        when(tasks.findById("T1")).thenReturn(Optional.of(t));
        return t;
    }

    private Task input(String title) { Task t = new Task(); t.setProjectId("P1"); t.setTitle(title); return t; }

    @Test void nonMemberCannotCreateOrRead() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class, () -> svc.create(outsider, input("x"))).getStatus());
        task("Dev One");
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class, () -> svc.get(outsider, "T1")).getStatus());
    }

    @Test void adminCanCreate() { assertDoesNotThrow(() -> svc.create(admin, input("by admin"))); }

    @Test void testerCannotCreateOrDelete() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class, () -> svc.create(tester, input("x"))).getStatus());
        task("Dev One");
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class, () -> svc.delete(tester, "T1")).getStatus());
    }

    @Test void testerCanOnlyChangeStatus() {
        task("Dev One");
        Task upd = new Task(); upd.setStatus("TESTING"); upd.setTitle("hacked"); upd.setAssignee("Tess");
        Task saved = svc.update(tester, "T1", upd);
        assertEquals("TESTING", saved.getStatus());
        assertEquals("x", saved.getTitle());
        assertEquals("Dev One", saved.getAssignee());
    }

    @Test void developerCanUpdateOwnTaskButNotReassign() {
        task("Dev One");
        Task upd = new Task(); upd.setStatus("IN_PROGRESS"); upd.setAssignee("Someone Else");
        Task saved = svc.update(dev, "T1", upd);
        assertEquals("IN_PROGRESS", saved.getStatus());
        assertEquals("Dev One", saved.getAssignee());
    }

    @Test void developerCannotTouchSomeoneElsesTask() {
        task("Another Person");
        Task upd = new Task(); upd.setStatus("DONE");
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class, () -> svc.update(dev, "T1", upd)).getStatus());
    }

    @Test void developerCannotDelete() {
        task("Dev One");
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class, () -> svc.delete(dev, "T1")).getStatus());
    }

    @Test void projectOwnerCanDeleteAndTaskCannotChangeProject() {
        task("Dev One");
        Task move = new Task(); move.setProjectId("OTHER");
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class, () -> svc.update(po, "T1", move)).getStatus());
        assertDoesNotThrow(() -> svc.delete(po, "T1"));
    }

    @Test void invalidStatusRejected() {
        Task in = input("x"); in.setStatus("HACKED");
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class, () -> svc.create(po, in)).getStatus());
    }

    @Test void clientSuppliedCreatorIsIgnored() {
        Task in = input("x"); in.setCreatedBy("someone-else");
        Task saved = svc.create(po, in);
        assertEquals("po", saved.getCreatedBy());
        assertNull(saved.getId());
    }
}

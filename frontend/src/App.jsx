import { useState, useEffect, useMemo, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useSprint } from "./hooks/useSprint";
import { projectApi, taskApi, sprintApi } from "./services/api";
import { useAuth, AuthProvider } from "./context/AuthContext";

import Sidebar from "./components/Sidebar";
import Dashboard from "./components/Dashboard";
import Board from "./components/Board";
import Backlog from "./components/Backlog";
import Projects from "./components/Projects";
import Sprints from "./components/Sprints";
import Analytics from "./components/Analytics";
import AiInsights from "./components/AiInsights";
import GoogleLinkCard from "./components/GoogleLinkCard";
import OAuthCallback from "./pages/OAuthCallback";
import Calendar from "./components/Calendar";
import Team from "./components/Team";
import Reports from "./components/Reports";
import Notifications from "./components/Notifications";
import Settings from "./components/Settings";

import Landing from "./pages/Landing";
import Signin from "./pages/Signin";
import Signup from "./pages/Signup";
import { ForgotPassword, ResetPassword, VerifyEmail } from "./pages/AccountRecovery";

import { COLS, ROLE_PERMISSIONS } from "./constants";
import { same, pretty, errorText, formatDate, timeAgo, daysUntil, readJSON } from "./utils/helpers";
import "./App.css";

const KNOWN_TABS = [
  "dashboard", "backlog", "board", "projects", "sprints",
  "calendar", "analytics", "team", "reports", "notifications", "settings",
];

function AppContent() {
  const { currentUser, logout, loading: authLoading, isAuthenticated } = useAuth();
  const authReady = !authLoading && isAuthenticated;
  const { projects, tasks, loading, load, setTasks } = useSprint(authReady);
  const location = useLocation();
  const navigate = useNavigate();

  const pathTab = location.pathname.replace(/^\//, "").split("/")[0];
  const tab = KNOWN_TABS.includes(pathTab) ? pathTab : "dashboard";
  const setTab = (t) => navigate(`/${t}`);

  const [theme, setTheme] = useState(() => localStorage.getItem("sprintiq-theme") || "dark");
  const [pForm, setPForm] = useState({ name: "", key: "", description: "" });
  const [tForm, setTForm] = useState({
    title: "",
    projectId: "",
    status: "TODO",
    assignee: "",
    storyPoints: 3,
    sprintId: "",
    priority: "MEDIUM",
  });
  const [sForm, setSForm] = useState({ name: "", projectId: "", startDate: "", endDate: "", goal: "", status: "ACTIVE" });
  const [sprints, setSprints] = useState([]);
  const [error, setError] = useState("");
  const [dismissed, setDismissed] = useState(() => readJSON("sprintiq-dismissed", []));
  const [teamMembers, setTeamMembers] = useState(() => readJSON("sprintiq-team-members", []));

  useEffect(() => {
    localStorage.setItem("sprintiq-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("sprintiq-dismissed", JSON.stringify(dismissed.slice(-200)));
  }, [dismissed]);

  useEffect(() => {
    localStorage.setItem("sprintiq-team-members", JSON.stringify(teamMembers));
  }, [teamMembers]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  const handleLogout = useCallback(async () => {
    await logout(); // revokes the refresh-token session on the server and clears the cookie
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  const guard = useCallback(async (fn) => {
    try {
      setError("");
      await fn();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  }, []);

  const loadSprints = useCallback(async () => {
    try {
      const data = await sprintApi.list();
      setSprints(Array.isArray(data) ? data : []);
    } catch (e) {
      setSprints([]);
      setError(`Could not load sprints: ${errorText(e)}`);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    loadSprints();
  }, [authReady, loadSprints]);

  const projectOf = useCallback((id) => projects.find((p) => same(p.id, id)), [projects]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "DONE").length;
    const byStatus = Object.keys(COLS).map((k) => ({
      k,
      label: COLS[k].label,
      color: COLS[k].color,
      count: tasks.filter((t) => t.status === k).length,
    }));
    const activeSprints = sprints.filter((s) => String(s.status || "").toUpperCase() === "ACTIVE").length;
    return {
      total,
      done,
      pending: total - done,
      pct: total ? Math.round((done / total) * 100) : 0,
      byStatus,
      activeSprints,
    };
  }, [tasks, sprints]);

  const projectStats = useMemo(
    () =>
      projects.map((p) => {
        const pTasks = tasks.filter((t) => same(t.projectId, p.id));
        const done = pTasks.filter((t) => t.status === "DONE").length;
        return {
          ...p,
          total: pTasks.length,
          done,
          pending: pTasks.length - done,
          progress: pTasks.length ? Math.round((done / pTasks.length) * 100) : 0,
          avatar: (p.key || p.name || "??").substring(0, 2).toUpperCase(),
        };
      }),
    [projects, tasks]
  );

  const recentTasks = useMemo(() => {
    const stamp = (t) => t.updatedAt || t.createdAt;
    const ordered = tasks.some(stamp)
      ? [...tasks].sort((a, b) => new Date(stamp(b) || 0) - new Date(stamp(a) || 0))
      : [...tasks].reverse();
    return ordered.slice(0, 6);
  }, [tasks]);

  const activeSprintList = useMemo(
    () =>
      sprints
        .filter((s) => String(s.status || "").toUpperCase() === "ACTIVE")
        .map((s) => {
          const start = new Date(s.startDate).getTime();
          const end = new Date(s.endDate).getTime();
          const valid = !isNaN(start) && !isNaN(end) && end > start;
          const elapsed = valid ? Math.min(100, Math.max(0, Math.round(((Date.now() - start) / (end - start)) * 100))) : 0;
          return { ...s, elapsed, left: s.endDate ? daysUntil(s.endDate) : null };
        }),
    [sprints]
  );

  const allNotifications = useMemo(() => {
    const list = [];

    const stamp = (t) => t.updatedAt || t.createdAt;
    const hasDates = tasks.some(stamp);
    const ordered = hasDates
      ? [...tasks].sort((a, b) => new Date(stamp(b) || 0) - new Date(stamp(a) || 0))
      : [...tasks].reverse();

    ordered.slice(0, 5).forEach((t) => {
      list.push({
        id: `task-${t.id}-${t.status}`,
        title: `Task moved to ${pretty(t.status)}`,
        msg: `${t.title}${projectOf(t.projectId) ? ` (${projectOf(t.projectId).key || projectOf(t.projectId).name})` : ""}`,
        time: timeAgo(stamp(t)),
        type: t.status,
      });
    });

    sprints.forEach((s) => {
      if (String(s.status || "").toUpperCase() !== "ACTIVE" || !s.endDate) return;
      const left = daysUntil(s.endDate);
      if (left === null) return;
      if (left < 0) {
        list.push({
          id: `sprint-overdue-${s.id}`,
          title: "Sprint past its end date",
          msg: `${s.name} ended ${Math.abs(left)} day${Math.abs(left) === 1 ? "" : "s"} ago and is still active.`,
          time: formatDate(s.endDate),
          type: "WARN",
        });
      } else if (left <= 2) {
        list.push({
          id: `sprint-ending-${s.id}`,
          title: "Sprint ending soon",
          msg: `${s.name} ends ${left === 0 ? "today" : `in ${left} day${left === 1 ? "" : "s"}`}.`,
          time: formatDate(s.endDate),
          type: "WARN",
        });
      }
    });

    if (projects.length > 0) {
      list.push({
        id: `summary-${projects.length}-${tasks.length}-${stats.done}`,
        title: "Workspace summary",
        msg: `${projects.length} project${projects.length === 1 ? "" : "s"}, ${tasks.length} task${tasks.length === 1 ? "" : "s"}, ${stats.done} done.`,
        time: "",
        type: "INFO",
      });
    }
    if (sprints.length === 0) {
      list.push({
        id: "sprint-tip",
        title: "No sprints yet",
        msg: "Create your first sprint from the Sprints tab.",
        time: "",
        type: "WARN",
      });
    }
    return list;
  }, [tasks, projects, sprints, stats.done, projectOf]);

  const notifications = useMemo(
    () => allNotifications.filter((n) => !dismissed.includes(n.id)),
    [allNotifications, dismissed]
  );

  const clearNotifications = () => setDismissed((d) => [...new Set([...d, ...allNotifications.map((n) => n.id)])]);

  // CHANGED: accepts data from Board / Backlog; falls back to tForm otherwise.
  const createTask = (data) =>
    guard(async () => {
      const fromForm = data && typeof data === "object" && !data.nativeEvent && !data.target;
      const src = fromForm ? data : tForm;

      if (!src.title?.trim() || !src.projectId) throw new Error("Enter a task title and choose a project.");

      await taskApi.create({
        ...src,
        title: src.title.trim(),
        assignee: (src.assignee || "").trim(),
        storyPoints: src.storyPoints === null || src.storyPoints === "" ? null : Number(src.storyPoints) || 0,
        sprintId: src.sprintId || null,
        priority: src.priority || "MEDIUM",
      });

      if (!fromForm) setTForm((f) => ({ ...f, title: "", assignee: "" }));
      await load();
    });

  const updateTask = async (t) => {
    try {
      setError("");
      await taskApi.update(t.id, t);
      await load();
    } catch (e) {
      const msg = errorText(e);
      setError(`Could not update task: ${msg}`);
      throw new Error(msg);
    }
  };

  const deleteTask = (t) => {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    guard(async () => {
      await taskApi.delete(t.id);
      setTasks((prev) => prev.filter((x) => !same(x.id, t.id)));
    });
  };

  const createProject = () =>
    guard(async () => {
      const name = pForm.name.trim();
      if (!name) throw new Error("Enter a project name.");
      const key = (pForm.key.trim() || name.slice(0, 4)).toUpperCase();
      await projectApi.create({ name, key, description: (pForm.description || "").trim() });
      setPForm({ name: "", key: "", description: "" });
      await load();
    });

  const updateProject = async (p) => {
    try {
      setError("");
      await projectApi.update(p.id, p);
      await load();
    } catch (e) {
      const msg = errorText(e);
      setError(`Could not update project: ${msg}`);
      throw new Error(msg);
    }
  };

  const deleteProject = (p) => {
    const n = tasks.filter((t) => same(t.projectId, p.id)).length;
    const extra = n ? ` Its ${n} task${n === 1 ? "" : "s"} may be affected.` : "";
    if (!window.confirm(`Delete project "${p.name}"?${extra}`)) return;
    guard(async () => {
      await projectApi.delete(p.id);
      await load();
    });
  };

  const createSprint = () =>
    guard(async () => {
      const { name, projectId, startDate, endDate, goal, status } = sForm;
      if (!name.trim() || !projectId || !startDate || !endDate)
        throw new Error("Sprint name, project, start date and end date are required.");
      if (new Date(endDate) < new Date(startDate)) throw new Error("End date must be on or after the start date.");
      await sprintApi.create({ name: name.trim(), projectId, startDate, endDate, goal: goal.trim(), status });
      setSForm({ name: "", projectId: "", startDate: "", endDate: "", goal: "", status: "ACTIVE" });
      await loadSprints();
    });

  const deleteSprint = (s) => {
    if (!window.confirm(`Delete sprint "${s.name}"?`)) return;
    guard(async () => {
      await sprintApi.delete(s.id);
      await loadSprints();
    });
  };

  const addMember = (name, role, email) => {
    const trimmedName = (name || "").trim();
    if (!trimmedName) {
      setError("Enter a member name.");
      return;
    }
    setError("");
    setTeamMembers((prev) => {
      const exists = prev.some((m) => m.name.trim().toLowerCase() === trimmedName.toLowerCase());
      if (exists) return prev;
      return [
        ...prev,
        {
          id: `member-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: trimmedName,
          role: (role || "").trim() || null,
          email: (email || "").trim() || null,
        },
      ];
    });
  };

  // CHANGED: show the full-screen loader only on the first load, not on every refresh.
  if (authLoading || (loading && projects.length === 0 && tasks.length === 0))
    return <div className={`app-root ${theme}`}><div className="loading-screen">Loading SprintIQ…</div></div>;

  // Role-aware navigation (UI convenience only - the backend enforces the real permissions).
  const allowedTabs = [...(ROLE_PERMISSIONS[currentUser?.role] || ["dashboard"]), "notifications", "settings"];
  if (!allowedTabs.includes(tab)) return <Navigate to="/dashboard" replace />;

  const title = tab.charAt(0).toUpperCase() + tab.slice(1);

  return (
    <div className={`app-root ${theme}`}>
      <Sidebar
        tab={tab}
        setTab={setTab}
        notificationCount={notifications.length}
        theme={theme}
        toggleTheme={toggleTheme}
        role={currentUser?.role}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      <main className="main">
        <div className="topbar">
          <h2>{title}</h2>
          {currentUser && (
            <div className="top-actions">
              <span className="muted">
                Welcome, <b>{currentUser.name}</b> &middot; Role: <b>{currentUser.role}</b>
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Dismiss">×</button>
          </div>
        )}

        {tab === "dashboard" && (
          <Dashboard
            projects={projects}
            sprints={sprints}
            tasks={tasks}
            stats={stats}
            projectStats={projectStats}
            recentTasks={recentTasks}
            activeSprintList={activeSprintList}
            projectOf={projectOf}
            setTab={setTab}
          />
        )}

        {/* CHANGED: props match the new Board.jsx; onRefresh added */}
        {tab === "board" && (
          <Board
            projects={projects}
            sprints={sprints}
            tasks={tasks}
            createTask={createTask}
            updateTask={updateTask}
            deleteTask={deleteTask}
            onRefresh={async () => { await load(); await loadSprints(); }}
          />
        )}

        {tab === "backlog" && (
          <Backlog
            tasks={tasks}
            projects={projects}
            sprints={sprints}
            createTask={createTask}
            updateTask={updateTask}
            deleteTask={deleteTask}
          />
        )}

        {tab === "projects" && (
          <Projects
            projects={projects}
            tasks={tasks}
            sprints={sprints}
            pForm={pForm}
            setPForm={setPForm}
            createProject={createProject}
            updateProject={updateProject}
            deleteProject={deleteProject}
            updateTask={updateTask}
            deleteTask={deleteTask}
          />
        )}

        {tab === "sprints" && (
          <Sprints
            projects={projects}
            sprints={sprints}
            sForm={sForm}
            setSForm={setSForm}
            createSprint={createSprint}
            deleteSprint={deleteSprint}
            projectOf={projectOf}
          />
        )}

        {tab === "calendar" && (
          <Calendar
            projects={projects}
            tasks={tasks}
            sprints={sprints}
            projectOf={projectOf}
            updateTask={updateTask}
            deleteTask={deleteTask}
          />
        )}

        {tab === "analytics" && (
          <>
            <Analytics projects={projects} tasks={tasks} sprints={sprints} />
            <AiInsights projects={projects} sprints={sprints} />
          </>
        )}

        {tab === "team" && (
          <Team
            projectStats={projectStats}
            tasks={tasks}
            teamMembers={teamMembers}
            addMember={addMember}
          />
        )}
        {tab === "reports" && (
          <Reports tasks={tasks} projects={projects} sprints={sprints} teamMembers={teamMembers} />
        )}

        {tab === "notifications" && (
          <Notifications notifications={notifications} clearNotifications={clearNotifications} />
        )}

        {tab === "settings" && (
          <>
            <Settings
              projects={projects}
              sprints={sprints}
              theme={theme}
              onThemeChange={setTheme}
              onSignOut={handleLogout}
            />
            <GoogleLinkCard />
          </>
        )}
      </main>
    </div>
  );
}

function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading SprintIQ…</div>;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RedirectIfAuthed({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading SprintIQ…</div>;
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RedirectIfAuthed><Landing /></RedirectIfAuthed>} />
      <Route path="/login" element={<RedirectIfAuthed><Signin /></RedirectIfAuthed>} />
      <Route path="/signin" element={<RedirectIfAuthed><Signin /></RedirectIfAuthed>} />
      <Route path="/register" element={<RedirectIfAuthed><Signup /></RedirectIfAuthed>} />
      <Route path="/signup" element={<RedirectIfAuthed><Signup /></RedirectIfAuthed>} />
      <Route path="/oauth/callback" element={<OAuthCallback />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/*" element={<RequireAuth><AppContent /></RequireAuth>} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
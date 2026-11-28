/*
  settingsStore.js
  ----------------------------------------------------------------------------
  Frontend-only persistence for the Settings page. There is no settings API
  yet, so everything here reads/writes a single localStorage key. Nothing in
  this file claims to talk to a backend or send real emails â€” see the
  Notifications section of Settings.jsx for the same caveat in the UI copy.

  When a Spring Boot settings API exists, the intended migration is:
    - keep loadSettings()/saveSection()'s call SHAPE the same
    - swap the localStorage read/write inside them for fetch() calls
    - Settings.jsx itself shouldn't need to change
*/

const STORAGE_KEY = "sprintiq_settings_v1";

export const DEFAULT_SETTINGS = {
  profile: {
    // Only used as a LOCAL fallback when no `currentUser` prop is passed in.
    // Once Spring Boot/JWT auth is connected, pass the real user in as a
    // prop and this local copy is ignored for display (see Settings.jsx).
    fullName: "",
    email: "",
    role: "", // never edited here â€” role changes must come from the backend
  },
  appearance: {
    theme: "light", // "light" | "dark" â€” only used if no external theme prop is supplied
    compactMode: false,
    sidebarState: "expanded", // "expanded" | "collapsed"
  },
  workspace: {
    name: "SprintIQ Workspace",
    description: "",
    defaultProjectId: "",
  },
  taskBoard: {
    defaultStatus: "TODO",
    defaultPriority: "MEDIUM",
    defaultSprintId: "",
    allowNoAssignee: true,
    allowNoDueDate: true,
  },
  notifications: {
    email: true,
    taskAssigned: true,
    taskDueSoon: true,
    taskOverdue: true,
    sprintStarting: true,
    sprintEnding: true,
    teamActivity: true,
  },
  preferences: {
    language: "English",
    dateFormat: "DD/MM/YYYY", // "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD"
    weekStartsOn: "Monday", // "Monday" | "Sunday"
    timeFormat: "12-hour", // "12-hour" | "24-hour"
  },
};

function cloneDefaults() {
  return typeof structuredClone === "function" ? structuredClone(DEFAULT_SETTINGS) : JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

function deepMergeSection(base, override) {
  if (!override || typeof override !== "object") return base;
  const out = { ...base };
  Object.keys(base).forEach((k) => {
    if (override[k] === undefined) return;
    out[k] =
      base[k] && typeof base[k] === "object" && !Array.isArray(base[k])
        ? deepMergeSection(base[k], override[k])
        : override[k];
  });
  return out;
}

export function loadSettings() {
  const defaults = cloneDefaults();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const merged = { ...defaults };
    Object.keys(defaults).forEach((section) => {
      merged[section] = deepMergeSection(defaults[section], parsed[section]);
    });
    return merged;
  } catch (err) {
    console.warn("SprintIQ settings: failed to read saved preferences, using defaults.", err);
    return defaults;
  }
}

function persist(full) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(full));
    return true;
  } catch (err) {
    console.error("SprintIQ settings: failed to save preferences.", err);
    return false;
  }
}

/** Merges `sectionData` into `current[sectionKey]`, persists, and returns the new full settings object. */
export function saveSection(current, sectionKey, sectionData) {
  const next = { ...current, [sectionKey]: { ...current[sectionKey], ...sectionData } };
  const ok = persist(next);
  return { settings: next, ok };
}

/** Clears saved preferences only. Never touches projects/tasks/users. */
export function resetSettings() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error("SprintIQ settings: failed to clear preferences.", err);
  }
  return cloneDefaults();
}

/**
 * For future use by the task-creation form (e.g. the "Create Task" modal on
 * the Board). Not wired up automatically since that component isn't part of
 * this change â€” import this where that form builds its initial state:
 *
 *   const defaults = getTaskCreationDefaults();
 *   // defaults.defaultStatus, defaults.defaultPriority, defaults.defaultSprintId,
 *   // defaults.allowNoAssignee, defaults.allowNoDueDate
 */
export function getTaskCreationDefaults() {
  return loadSettings().taskBoard;
}

/**
 * Metadata only â€” which settings sections each future role is expected to
 * see. This is NOT a security boundary: it only drives a small "role" badge
 * in the UI so the page is ready to be gated once Spring Security/JWT roles
 * exist server-side. Do not use this to hide anything sensitive.
 */
export const ROLE_SECTION_SCOPE = {
  ADMIN: ["profile", "appearance", "workspace", "taskBoard", "notifications", "preferences", "danger"],
  PRODUCT_OWNER: ["profile", "appearance", "workspace", "notifications", "preferences", "danger"],
  SCRUM_MASTER: ["profile", "appearance", "taskBoard", "notifications", "preferences", "danger"],
  DEVELOPER: ["profile", "appearance", "notifications", "preferences", "danger"],
  TESTER: ["profile", "appearance", "notifications", "preferences", "danger"],
};

export const SECTION_ROLE_LABEL = {
  workspace: "Admin",
  taskBoard: "Admin / Scrum Master",
};

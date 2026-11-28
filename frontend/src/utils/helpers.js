export const same = (a, b) => String(a) === String(b);

export const pretty = (s) =>
  String(s || "")
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export const errorText = (e) =>
  e?.response?.data?.message || e?.response?.data?.error || e?.message || "Something went wrong";

export const formatDate = (d) => {
  if (!d) return "â€”";
  const date = new Date(d);
  return isNaN(date) ? String(d) : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export const timeAgo = (d) => {
  if (!d) return "";
  const t = new Date(d).getTime();
  if (isNaN(t)) return "";
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

export const daysUntil = (d) => {
  const end = new Date(d);
  if (isNaN(end)) return null;
  end.setHours(23, 59, 59, 999);
  return Math.ceil((end.getTime() - Date.now()) / 86400000);
};

export const readJSON = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

export const CATEGORIES = [
  { id: "DSA", color: "#7fb6ee" },
  { id: "Aptitude", color: "#cfe6fb" },
  { id: "Core CS", color: "#3e7fc4" },
  { id: "Projects", color: "#9cc8f2" },
  { id: "Communication", color: "#1d3a7a" },
  { id: "Placement", color: "#3e7fc4" },
  { id: "Health", color: "#2f6fb8" },
  { id: "Personal", color: "#1d3a7a" },
];

export const catColor = (id) => (CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1]).color;

export const REPEATS = [
  { id: "none", label: "Never" },
  { id: "daily", label: "Every day" },
  { id: "weekdays", label: "Weekdays" },
  { id: "weekly", label: "Every week" },
];

export const MOODS = ["😫", "😕", "😐", "🙂", "🤩"];

export const APP_STATUSES = ["Wishlist", "Applied", "Online Test", "Interview", "Offer", "Rejected"];

export const STATUS_COLORS = {
  Wishlist: "#1d3a7a",
  Applied: "#3e7fc4",
  "Online Test": "#cfe6fb",
  Interview: "#9cc8f2",
  Offer: "#2f6fb8",
  Rejected: "#b42318",
};

// UUIDs, because the backend uses them as primary keys and keeps them across syncs
const hex = (n) => Math.floor(Math.random() * 16 ** n).toString(16).padStart(n, "0");
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
export const isUuid = (s) => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

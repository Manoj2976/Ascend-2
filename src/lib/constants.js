export const CATEGORIES = [
  { id: "DSA", color: "#b5c86e" },
  { id: "Aptitude", color: "#e8c98a" },
  { id: "Core CS", color: "#7fd8b2" },
  { id: "Projects", color: "#a8d8a8" },
  { id: "Communication", color: "#a9cbb8" },
  { id: "Placement", color: "#7fd8b2" },
  { id: "Health", color: "#69d68f" },
  { id: "Personal", color: "#a9cbb8" },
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
  Wishlist: "#a9cbb8",
  Applied: "#7fd8b2",
  "Online Test": "#e8c98a",
  Interview: "#a8d8a8",
  Offer: "#69d68f",
  Rejected: "#ff453a",
};

// UUIDs, because the backend uses them as primary keys and keeps them across syncs
const hex = (n) => Math.floor(Math.random() * 16 ** n).toString(16).padStart(n, "0");
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
export const isUuid = (s) => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

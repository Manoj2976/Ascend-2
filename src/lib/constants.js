export const CATEGORIES = [
  { id: "DSA", color: "#969db3" },
  { id: "Aptitude", color: "#b7bde0" },
  { id: "Core CS", color: "#93a5fd" },
  { id: "Projects", color: "#a8aec2" },
  { id: "Communication", color: "#7c86c9" },
  { id: "Placement", color: "#93a5fd" },
  { id: "Health", color: "#8b93e8" },
  { id: "Personal", color: "#7c86c9" },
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
  Wishlist: "#7c86c9",
  Applied: "#93a5fd",
  "Online Test": "#b7bde0",
  Interview: "#a8aec2",
  Offer: "#8b93e8",
  Rejected: "#ff453a",
};

// UUIDs, because the backend uses them as primary keys and keeps them across syncs
const hex = (n) => Math.floor(Math.random() * 16 ** n).toString(16).padStart(n, "0");
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}`;
export const isUuid = (s) => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

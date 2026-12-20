export default function Check({ checked, onChange, color = "var(--green)" }) {
  return (
    <button
      type="button"
      className={`check ${checked ? "on" : ""}`}
      style={{ "--c": color }}
      aria-pressed={checked}
      aria-label={checked ? "Mark as not done" : "Mark as done"}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path
          className="check-path"
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="1"
        />
      </svg>
    </button>
  );
}

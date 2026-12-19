import { Background } from "./Layout";

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth-wrap">
      <Background />
      <main className="auth-card glass">
        <div className="auth-brand">
          <img src="/icon.svg" alt="" width="44" height="44" />
          <span>Ascend</span>
        </div>
        <h1>{title}</h1>
        <p className="muted auth-sub">{subtitle}</p>
        {children}
        {footer && <div className="auth-foot">{footer}</div>}
      </main>
    </div>
  );
}

export function PasswordInput({ value, onChange, show, onToggle, autoComplete, id, placeholder }) {
  return (
    <div className="pw">
      <input
        id={id}
        className="input"
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
      />
      <button type="button" className="pw-toggle" onClick={onToggle} aria-label={show ? "Hide password" : "Show password"}>
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

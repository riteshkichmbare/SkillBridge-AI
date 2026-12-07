import { useState } from "react";
import { passwordIssues } from "../utils/validators.js";

const RULE_COUNT = 3;

export default function PasswordField({
  id = "password",
  label = "Password",
  value,
  onChange,
  showRules = false,
  autoComplete = "current-password",
}) {
  const [visible, setVisible] = useState(false);
  const issues = showRules ? passwordIssues(value) : [];
  const metCount = RULE_COUNT - issues.length;

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          className="link-btn"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      {showRules && value.length > 0 && (
        <>
          <div className="strength" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < metCount ? `on on-${metCount}` : ""} />
            ))}
          </div>
          {issues.length > 0 && (
            <ul className="rules">
              {issues.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

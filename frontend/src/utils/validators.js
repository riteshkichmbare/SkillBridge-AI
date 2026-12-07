export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_PASSWORD_LENGTH = 10;

// Returns a list of rules the password still fails.
// The backend must enforce the same rules; this is only for fast feedback.
export function passwordIssues(pw) {
  const issues = [];
  if (pw.length < MIN_PASSWORD_LENGTH) issues.push(`At least ${MIN_PASSWORD_LENGTH} characters`);
  if (!/[A-Za-z]/.test(pw)) issues.push("At least one letter");
  if (!/\d/.test(pw)) issues.push("At least one number");
  return issues;
}

export function validateEmail(email) {
  if (!email.trim()) return "Email is required";
  if (!EMAIL_RE.test(email.trim())) return "Enter a valid email address";
  return "";
}

export function validateHours(value, min = 1) {
  const n = Number(value);
  if (value === "" || Number.isNaN(n)) return "Enter a number";
  if (!Number.isInteger(n)) return "Use a whole number of hours";
  if (n < min || n > 60) return `Hours per week must be between ${min} and 60`;
  return "";
}

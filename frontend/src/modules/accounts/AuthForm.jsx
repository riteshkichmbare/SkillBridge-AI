// The form shared by all account pages. `onSubmit` gets { email, password } and may throw an Error.
import { useState } from 'react'
import './AuthForm.css'

export default function AuthForm({
  title,
  button = title,
  email = true,
  password = true,
  newPassword = false,
  passwordLabel = 'Password',
  onSubmit,
  children,
}) {
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setSubmitting(true)
    try {
      await onSubmit(values)
    } catch (err) {
      setError(err.message)
    }
    setSubmitting(false)
  }

  return (
    <form className="auth-form" method="post" onSubmit={handleSubmit}>
      <h1>{title}</h1>
      {email && (
        <>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </>
      )}
      {password && (
        <>
          <label htmlFor="password">{passwordLabel}</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={newPassword ? 'new-password' : 'current-password'}
            minLength={newPassword ? 8 : undefined}
            maxLength={128}
            aria-describedby={newPassword ? 'password-hint' : undefined}
            required
          />
        </>
      )}
      {newPassword && <small id="password-hint">At least 8 characters.</small>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={submitting}>
        {submitting ? 'Please wait…' : button}
      </button>
      <div className="auth-links">{children}</div>
    </form>
  )
}

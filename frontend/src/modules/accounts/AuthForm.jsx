// The email and password form shared by the log in and sign up pages.
import { useState } from 'react'
import { postJson } from '../../api.js'
import './AuthForm.css'

export default function AuthForm({ title, endpoint, newPassword = false, onAuth, children }) {
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setSubmitting(true)
    try {
      const { user } = await postJson(endpoint, { email, password })
      onAuth(user)
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <form className="auth-form" method="post" onSubmit={handleSubmit}>
      <h1>{title}</h1>
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required />
      <label htmlFor="password">Password</label>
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
      {newPassword && <small id="password-hint">At least 8 characters.</small>}
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={submitting}>
        {submitting ? 'Please wait…' : title}
      </button>
      <p>{children}</p>
    </form>
  )
}

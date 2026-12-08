// Accounts and profile (S1-S5). Owner: Shreya. Opened from the link in the reset email.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { postJson } from '../../api.js'
import AuthForm from './AuthForm.jsx'

export default function ResetPasswordPage({ onReset }) {
  const [params] = useSearchParams()
  const [message, setMessage] = useState('')

  async function changePassword({ password }) {
    const token = params.get('token') ?? ''
    const { detail } = await postJson('/auth/reset-password', { token, new_password: password })
    setMessage(detail)
    // The server has logged out every browser, including this one.
    onReset()
  }

  if (message) {
    return (
      <div className="auth-form">
        <h1>New password</h1>
        <p role="status">{message}</p>
        <Link to="/login">Log in</Link>
      </div>
    )
  }

  return (
    <AuthForm
      title="New password"
      button="Change password"
      email={false}
      newPassword
      passwordLabel="New password"
      onSubmit={changePassword}
    >
      <Link to="/forgot-password">Request a new link</Link>
    </AuthForm>
  )
}

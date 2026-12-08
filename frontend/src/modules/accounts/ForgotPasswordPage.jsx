// Accounts and profile (S1-S5). Owner: Shreya.
import { useState } from 'react'
import { Link } from 'react-router'
import { postJson } from '../../api.js'
import AuthForm from './AuthForm.jsx'

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('')

  async function sendLink(values) {
    const { detail } = await postJson('/auth/forgot-password', values)
    setMessage(detail)
  }

  if (message) {
    return (
      <div className="auth-form">
        <h1>Forgot password</h1>
        <p role="status">{message}</p>
        <Link to="/login">Back to log in</Link>
      </div>
    )
  }

  return (
    <AuthForm title="Forgot password" button="Send reset link" password={false} onSubmit={sendLink}>
      <Link to="/login">Back to log in</Link>
    </AuthForm>
  )
}

// Accounts and profile (S1-S5). Owner: Shreya.
import { Link } from 'react-router'
import { postJson } from '../../api.js'
import AuthForm from './AuthForm.jsx'

export default function LoginPage({ onAuth }) {
  async function logIn(values) {
    const { user } = await postJson('/auth/login', values)
    onAuth(user)
  }

  return (
    <AuthForm title="Log in" onSubmit={logIn}>
      <Link to="/forgot-password">Forgot password?</Link>
      <span>
        New here? <Link to="/signup">Create an account</Link>
      </span>
    </AuthForm>
  )
}

// Accounts and profile (S1-S5). Owner: Shreya.
import { Link } from 'react-router'
import { postJson } from '../../api.js'
import AuthForm from './AuthForm.jsx'

export default function SignupPage({ onAuth }) {
  async function signUp(values) {
    const { user } = await postJson('/auth/signup', values)
    onAuth(user)
  }

  return (
    <AuthForm title="Create account" newPassword onSubmit={signUp}>
      <span>
        Already have an account? <Link to="/login">Log in</Link>
      </span>
    </AuthForm>
  )
}

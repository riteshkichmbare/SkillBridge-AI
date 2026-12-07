// Accounts and profile (S1-S5). Owner: Shreya.
import { Link } from 'react-router'
import AuthForm from './AuthForm.jsx'

export default function LoginPage({ onAuth }) {
  return (
    <AuthForm key="login" title="Log in" endpoint="/auth/login" onAuth={onAuth}>
      New here? <Link to="/signup">Create an account</Link>
    </AuthForm>
  )
}

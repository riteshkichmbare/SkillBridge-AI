// Accounts and profile (S1-S5). Owner: Shreya.
import { Link } from 'react-router'
import AuthForm from './AuthForm.jsx'

export default function SignupPage({ onAuth }) {
  return (
    <AuthForm key="signup" title="Sign up" endpoint="/auth/signup" newPassword onAuth={onAuth}>
      Already have an account? <Link to="/login">Log in</Link>
    </AuthForm>
  )
}

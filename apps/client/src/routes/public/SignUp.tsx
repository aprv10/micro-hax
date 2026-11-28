import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { EmailForm } from '../../components/auth/EmailForm'
import { GoogleButton } from '../../components/auth/GoogleButton'
import { native } from '../../lib/auth'
import { AuthLayout } from './AuthLayout'

export function SignUp({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  const [confirmation, setConfirmation] = useState('')
  return <AuthLayout dark={dark} toggleTheme={toggleTheme}>
    {confirmation ? <>
      <span className="access-mail" aria-hidden="true"><Mail size={22} /></span>
      <h1>Check your inbox</h1>
      <p className="muted" role="status">We sent a confirmation link to <strong>{confirmation}</strong>. Open it, then sign in if asked.</p>
      <Link className="button secondary" to="/signin">Back to sign in</Link>
    </> : <>
      <h1>Create your account</h1>
      <GoogleButton signup />
      {!native && <div className="access-divider">or use email</div>}
      <EmailForm signup onSent={setConfirmation} />
      <div className="access-links">
        <p>Already have an account? <Link className="text-button" to="/signin">Sign in</Link></p>
      </div>
    </>}
  </AuthLayout>
}

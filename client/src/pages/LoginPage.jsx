import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Radar } from 'lucide-react'
import { useAuth } from '../context/useAuth.js'
import { validateLoginForm } from '../utils/validation.js'
import { ErrorBanner } from '../components/ui/StateViews.jsx'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectPath = location.state?.from?.pathname || '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const errors = validateLoginForm({ email, password })
    setFieldErrors(errors)
    setSubmitError(null)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      await login({ email: email.trim().toLowerCase(), password })
      navigate(redirectPath, { replace: true })
    } catch (error) {
      setSubmitError(error)
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setFieldErrors(error.fieldErrors)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            <Radar size={18} />
          </span>
          <span className="auth-brand-name">Blast Radius</span>
        </div>

        <h1 className="auth-heading">Sign in</h1>
        <p className="auth-subtitle">
          Analyze service dependencies and change impact across your repositories.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {submitError ? <ErrorBanner error={submitError} /> : null}

          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className={`form-input${fieldErrors.email ? ' invalid' : ''}`}
              placeholder="developer@company.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }))
                }
              }}
              disabled={isSubmitting}
              autoFocus
            />
            {fieldErrors.email ? (
              <span className="form-error">{fieldErrors.email}</span>
            ) : null}
          </div>

          <div className="form-group">
            <label htmlFor="login-password" className="form-label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className={`form-input${fieldErrors.password ? ' invalid' : ''}`}
              placeholder="8–15 characters"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }))
                }
              }}
              disabled={isSubmitting}
            />
            {fieldErrors.password ? (
              <span className="form-error">{fieldErrors.password}</span>
            ) : null}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="auth-footer">
          Don&apos;t have an account?{' '}
          <Link to="/register">Create an organization</Link>
        </div>
      </div>
    </div>
  )
}

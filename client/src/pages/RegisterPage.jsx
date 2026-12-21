import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Radar } from 'lucide-react'
import { useAuth } from '../context/useAuth.js'
import { validateRegisterForm } from '../utils/validation.js'
import { ErrorBanner } from '../components/ui/StateViews.jsx'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const errors = validateRegisterForm({
      name,
      email,
      password,
      organizationName,
    })
    setFieldErrors(errors)
    setSubmitError(null)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      await register({
        name: name.trim(),
        organizationName: organizationName.trim(),
        email: email.trim().toLowerCase(),
        password,
      })
      navigate('/dashboard', { replace: true })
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

        <h1 className="auth-heading">Create your workspace</h1>
        <p className="auth-subtitle">
          Register an owner account and organization tenant to start scanning repositories.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {submitError ? <ErrorBanner error={submitError} /> : null}

          <div className="form-group">
            <label htmlFor="register-name" className="form-label">
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              className={`form-input${fieldErrors.name ? ' invalid' : ''}`}
              placeholder="Ada Lovelace"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }))
                }
              }}
              disabled={isSubmitting}
              autoFocus
            />
            {fieldErrors.name ? (
              <span className="form-error">{fieldErrors.name}</span>
            ) : null}
          </div>

          <div className="form-group">
            <label htmlFor="register-org" className="form-label">
              Organization name
            </label>
            <input
              id="register-org"
              type="text"
              autoComplete="organization"
              className={`form-input${
                fieldErrors.organizationName ? ' invalid' : ''
              }`}
              placeholder="Acme Engineering"
              value={organizationName}
              onChange={(event) => {
                setOrganizationName(event.target.value)
                if (fieldErrors.organizationName) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    organizationName: undefined,
                  }))
                }
              }}
              disabled={isSubmitting}
            />
            {fieldErrors.organizationName ? (
              <span className="form-error">{fieldErrors.organizationName}</span>
            ) : null}
          </div>

          <div className="form-group">
            <label htmlFor="register-email" className="form-label">
              Email address
            </label>
            <input
              id="register-email"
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
            />
            {fieldErrors.email ? (
              <span className="form-error">{fieldErrors.email}</span>
            ) : null}
          </div>

          <div className="form-group">
            <label htmlFor="register-password" className="form-label">
              <span>Password</span>
              <span className="form-label-optional">8–15 characters</span>
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              className={`form-input${fieldErrors.password ? ' invalid' : ''}`}
              placeholder="Choose an 8–15 character password"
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
            ) : (
              <span className="form-hint">
                API requires between 8 and 15 characters.
              </span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating workspace...' : 'Create account'}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </div>
  )
}

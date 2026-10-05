import { useState, useId } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from './AuthContext'
import './auth.css'

function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters.'
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least 1 uppercase letter.'
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least 1 lowercase letter.'
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least 1 number.'
  }
  return null
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || ''
  const rawMsg = err instanceof Error ? err.message : String(err)
  const lowerMsg = rawMsg.toLowerCase()

  if (lowerMsg.includes('already taken')) {
    return rawMsg
  }

  if (
    code.includes('wrong-password') ||
    code.includes('invalid-credential') ||
    code.includes('invalid-login-credentials') ||
    lowerMsg.includes('wrong password') ||
    lowerMsg.includes('invalid credential')
  ) {
    return 'Incorrect email or password.'
  }

  if (
    code.includes('email-already-in-use') ||
    lowerMsg.includes('email already in use')
  ) {
    return 'An account with this email already exists.'
  }

  if (
    code.includes('user-not-found') ||
    lowerMsg.includes('user not found')
  ) {
    return 'No account found with this email.'
  }

  if (
    code.includes('weak-password') ||
    lowerMsg.includes('weak password')
  ) {
    return 'Password is too weak.'
  }

  if (
    code.includes('network-request-failed') ||
    lowerMsg.includes('network error') ||
    lowerMsg.includes('network request failed')
  ) {
    return 'Network error. Check your connection.'
  }

  return (
    rawMsg
      .replace('Firebase: ', '')
      .replace(/\(auth\/[^)]+\)\.?/, '')
      .trim() || 'Authentication failed.'
  )
}

export default function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const { login, signup } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const emailId = useId()
  const passwordId = useId()
  const displayNameId = useId()

  const from = (location.state as { from?: string } | null)?.from || '/whot/online'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Please enter a valid email address.')
      return
    }

    if (mode === 'signup') {
      const passwordError = validatePassword(password)
      if (passwordError) {
        setError(passwordError)
        return
      }
    }

    setLoading(true)
    try {
      if (mode === 'login') {
        await login(cleanEmail, password)
      } else {
        const cleanName = displayName.trim() || cleanEmail.split('@')[0]
        await signup(cleanEmail, password, cleanName)
      }
      navigate(from, { replace: true })
    } catch (err: unknown) {
      setError(mapAuthError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* Top bar */}
        <div className="auth-top-bar">
          <Link to="/whot/menu" className="auth-back-link">
            <span>Whot Menu</span>
          </Link>
          <span className="auth-brand-tag">WHOT ONLINE</span>
        </div>

        {/* Header */}
        <div className="auth-logo">
          <h1 className="auth-title">
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </h1>
          <p className="auth-subtitle">
            {mode === 'login'
              ? 'Enter your credentials to continue to Whot Online'
              : 'Set up your gamertag and password to join matches'}
          </p>
        </div>

        {/* Toggle Login / Sign Up */}
        <div className="auth-tabs" role="tablist" aria-label="Sign in or Create account">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login')
              setError('')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setMode('signup')
              setError('')
            }}
          >
            Create account
          </button>
        </div>

        <form id="auth-form" className="auth-form" onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="auth-field">
              <label htmlFor={displayNameId} className="auth-label">
                Display Name / Gamertag
              </label>
              <div className="auth-input-wrapper">
                <input
                  id={displayNameId}
                  type="text"
                  className="auth-input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="PlayerOne"
                  autoComplete="nickname"
                  required
                />
              </div>
            </div>
          )}

          <div className="auth-field">
            <label htmlFor={emailId} className="auth-label">
              Email Address
            </label>
            <div className="auth-input-wrapper">
              <input
                id={emailId}
                type="email"
                className="auth-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="player@domain.com"
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor={passwordId} className="auth-label">
              Password
            </label>
            <div className="auth-input-wrapper">
              <input
                id={passwordId}
                type="password"
                className="auth-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
              />
            </div>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
            id="auth-submit-btn"
          >
            {loading ? (
              <span className="auth-spinner" aria-label="Authenticating..." />
            ) : mode === 'login' ? (
              <span>Sign in</span>
            ) : (
              <span>Create account</span>
            )}
          </button>
        </form>

        <div className="auth-footer">
          <p className="auth-footer-note">
            {mode === 'login' ? 'Need an account? ' : 'Already have an account? '}
            <button
              type="button"
              className="auth-link-button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login')
                setError('')
              }}
            >
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </p>

          <p className="auth-footer-sublink">
            <Link to="/" className="auth-hub-link">
              Return to Hub
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

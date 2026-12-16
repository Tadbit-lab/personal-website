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

  const { login, signup, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const emailId = useId()
  const passwordId = useId()
  const displayNameId = useId()

  const from = (location.state as { from?: string } | null)?.from || '/whot/online'

  const handleGoogleSignIn = async () => {
    setError('')
    setLoading(true)
    try {
      await loginWithGoogle()
      navigate(from, { replace: true })
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || ''
      if (
        code.includes('popup-closed-by-user') ||
        code.includes('cancelled-popup-request')
      ) {
        return
      }
      setError(mapAuthError(err))
    } finally {
      setLoading(false)
    }
  }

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
    <div className={`auth-page nf-shell auth-mode-${mode}`}>
      <div className="auth-card nf-auth-card">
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

        {/* Google Sign-In */}
        <button
          type="button"
          className="auth-google-btn"
          onClick={handleGoogleSignIn}
          disabled={loading}
          id="google-signin-btn"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="auth-separator">
          <span>or with email</span>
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

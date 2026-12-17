import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { Icon } from '../components/Icons'
import { useBodyClass } from '../hooks/useBodyClass'
import { saveSession, type User } from '../lib/queue'
import { supabase } from '../supabase'

export function LoginPage() {
  useBodyClass('school-bg')
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }
    const { data, error: rpcError } = await supabase.rpc('login_staff', {
      p_username: username,
      p_password: password,
    })
    if (rpcError) {
      setError(rpcError.message)
      return
    }
    const result = data as { ok: boolean; error?: string; token?: string; user?: User }
    if (!result.ok || !result.token || !result.user) {
      setError(result.error || 'Wrong username or password.')
      return
    }
    saveSession(result.token, result.user)
    navigate(result.user.role === 'admin' ? '/admin' : result.user.window_id ? `/window/${result.user.window_id}` : '/')
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <CleanLogo
          className="lg-wrap"
          imgClassName="lg-img"
          fallbackClassName="lg-fallback"
          fallbackIcon="landmark"
          fallbackSize={36}
        />

        <h1 className="login-title">Staff Login</h1>
        <span className="login-pill">PCC Registrar Office</span>
        <p className="login-note">Authorized registrar staff only.</p>

        <form onSubmit={submit} className="login-form">
          <div className="login-label">Sign in to continue</div>

          <label className="field">
            <Icon name="user" size={18} />
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              autoFocus
              required
            />
          </label>
          <label className="field">
            <Icon name="lock" size={18} />
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="pw-eye"
              onClick={() => setShowPw(v => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              title={showPw ? 'Hide password' : 'Show password'}
            >
              <Icon name={showPw ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </label>

          {error && <div className="login-err">{error}</div>}

          <button className="btn login-btn" type="submit">
            Login
          </button>
        </form>

        <Link className="login-back" to="/">
          <Icon name="back" size={16} /> Back to menu
        </Link>
      </div>
    </div>
  )
}

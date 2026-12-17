import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { Icon } from '../components/Icons'
import { useBodyClass } from '../hooks/useBodyClass'
import { clearSession, getStatus, readSession, refreshMe, type WindowStatus } from '../lib/queue'
import { supabase } from '../supabase'

export function WindowPage() {
  useBodyClass('win-bg', '/PCC-LOGO/registrar.png')
  const { id } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState(() => readSession())
  const [windows, setWindows] = useState<WindowStatus[]>([])
  const [nextNo, setNextNo] = useState<number>(1)
  const [number, setNumber] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!session) {
      navigate('/login')
    }
  }, [session, navigate])

  useEffect(() => {
    if (!session?.token) return
    const syncMe = () => {
      refreshMe(session.token)
        .then(res => {
          if (res.ok && res.user) {
            setSession({ token: session.token, user: res.user })
          }
        })
        .catch(() => {})
    }
    syncMe()
    const timer = window.setInterval(syncMe, 5000)
    return () => window.clearInterval(timer)
  }, [session?.token])

  useEffect(() => {
    const load = () =>
      getStatus()
        .then(d => {
          setWindows(d.windows)
          setNextNo(d.next_no)
        })
        .catch(() => {})
    load()
    const timer = window.setInterval(load, 2000)
    return () => window.clearInterval(timer)
  }, [])

  if (!session) return null

  const canSwitch = session.user.role === 'admin'
  const winId = Number(id)

  const logout = () => {
    clearSession()
    navigate('/login')
  }

  if (!canSwitch) {
    if (!session.user.window_id) {
      return (
        <div className="wrap wwrap" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
          <div className="wpanel" style={{ maxWidth: 460, width: '100%' }}>
            <div className="wlabel">Access restricted</div>
            <h2 style={{ margin: '8px 0 10px', color: '#0a2f7a', fontSize: '1.5rem' }}>No window assigned yet</h2>
            <p style={{ color: '#5b7191', fontWeight: 600, margin: '0 0 22px' }}>
              Please ask the admin to assign your account (<b>{session.user.username}</b>) to a window.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link className="btn gray" to="/">
                <Icon name="back" size={16} /> Back to menu
              </Link>
              <button type="button" className="btn bad" onClick={logout}>
                <Icon name="logout" size={16} /> Logout
              </button>
            </div>
          </div>
        </div>
      )
    }
    if (winId !== session.user.window_id) {
      return <Navigate to={`/window/${session.user.window_id}`} replace />
    }
  }

  const current = windows.find(w => w.id === winId)
  const state = current?.state || ''
  const closed = state === 'closed'
  const busy = state === 'busy'

  const action = async (name: string, queueNo?: number) => {
    setMessage('')
    if (!supabase) return
    const { data, error } = await supabase.rpc('window_action', {
      p_token: session.token,
      p_action: name,
      p_window_id: winId,
      p_queue_no: queueNo ?? null,
    })
    if (error) {
      setMessage(error.message)
      return
    }
    const result = data as { ok: boolean; error?: string }
    if (!result.ok) {
      setMessage(result.error || 'Action failed.')
    } else {
      setNumber('')
    }
    getStatus()
      .then(d => {
        setWindows(d.windows)
        setNextNo(d.next_no)
      })
      .catch(() => {})
  }

  return (
    <div className="wrap wwrap">
      <div className="hdr">
        <div className="hdr-brand">
          <CleanLogo className="hdr-logo img" fallbackClassName="hdr-logo" fallbackIcon="window" fallbackSize={32} />
          <div>
            <h1 className="hdr-title">{current?.name || `Window ${winId}`}</h1>
            <span className="hdr-sub">PCC Registrar Office</span>
          </div>
        </div>
        <div className="hdr-actions">
          <span className="who-pill">
            <Icon name="user" size={16} /> {session.user.username}
          </span>
          <span id="badge" className={`badge ${state}`}>
            {state === 'busy' ? 'serving' : state === 'closed' ? 'break time' : state || '…'}
          </span>
          <Link className="btn gray sm" to="/">
            <Icon name="back" size={16} /> Menu
          </Link>
          <button type="button" className="btn gray sm" onClick={logout}>
            <Icon name="logout" size={16} /> Logout
          </button>
        </div>
      </div>

      {canSwitch && (
        <div className="wstrip wsw">
          {windows.map(x => (
            <Link className={`wchip${x.id === winId ? ' here' : ''}`} to={`/window/${x.id}`} key={x.id}>
              <i className={`dot ${x.state}`} />
              <span>
                {x.name}
                <small>{x.id === winId ? 'You are here' : 'Switch'}</small>
              </span>
            </Link>
          ))}
        </div>
      )}

      <div className="wgrid">
        <div className="wpanel">
          <div className="wlabel">Now serving</div>
          <div className="wnum" id="cur">
            {current?.queue_no || '—'}
          </div>
          <div id="msg">{message}</div>

          <div className="ctrl">
            <button
              type="button"
              className="btn ok"
              id="bNext"
              disabled={closed || busy}
              onClick={() => action('call_next')}
            >
              <Icon name="megaphone" size={22} />
              <span>
                Call next <small id="nextNo">#{nextNo}</small>
              </span>
            </button>
            <button type="button" className="btn warn" id="bRecall" disabled={!busy} onClick={() => action('recall')}>
              <Icon name="repeat" size={22} /> Recall
            </button>
            <button type="button" className="btn" id="bDone" disabled={!busy} onClick={() => action('done')}>
              <Icon name="check" size={22} /> Done
            </button>
            <button type="button" className="btn bad" id="bSkip" disabled={!busy} onClick={() => action('skip')}>
              <Icon name="skip" size={22} /> Skip / no-show
            </button>
          </div>

          <div className="wsplit" />

          <div className="callrow">
            <input
              type="number"
              id="num"
              min="1"
              max="500"
              value={number}
              onChange={e => setNumber(e.target.value)}
              placeholder="1-500"
            />
            <button
              type="button"
              className="btn gray"
              id="bNum"
              disabled={closed || busy}
              onClick={() => action('call_number', Number(number))}
            >
              <Icon name="hash" size={18} /> Call this number
            </button>
          </div>
          <div className="callrow">
            <button type="button" className="btn gray" id="bToggle" onClick={() => action('set_status')}>
              <Icon name="power" size={18} /> {closed ? 'Set available' : 'Close window (break)'}
            </button>
          </div>
        </div>

        <div className="wside">
          <div className="wlabel left">Other windows</div>
          <div className="winlist" id="others">
            {windows
              .filter(w => w.id !== winId)
              .map(w => (
                <div className="it" key={w.id}>
                  <span className="n">
                    <i className={`dot ${w.state}`} />
                    {w.name}
                  </span>
                  <span className="r">
                    <b>{w.queue_no || '—'}</b>
                    <span className={`badge ${w.state}`}>
                      {w.state === 'busy' ? 'serving' : w.state === 'closed' ? 'break time' : w.state}
                    </span>
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

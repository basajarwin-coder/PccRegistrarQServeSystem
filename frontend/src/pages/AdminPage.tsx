import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { ConfirmModal } from '../components/ConfirmModal'
import { Icon } from '../components/Icons'
import { useBodyClass } from '../hooks/useBodyClass'
import { clearSession, getStatus, readSession, type User, type WindowStatus } from '../lib/queue'
import { supabase } from '../supabase'

type DashboardData = {
  ok: boolean
  error?: string
  users: User[]
  windows: { id: number; name: string; status: string }[]
  served_today: number
  called_today: number
  per_window: { window_id: number; count: number }[]
  limits: { enabled: boolean; daily: number; per_window: number }
}

export function AdminPage() {
  useBodyClass('admin-bg', '/PCC-LOGO/registrar.png')
  const navigate = useNavigate()
  const [session] = useState(() => readSession())
  const [liveWindows, setLiveWindows] = useState<WindowStatus[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [servedToday, setServedToday] = useState(0)
  const [calledToday, setCalledToday] = useState(0)
  const [perWin, setPerWin] = useState<Record<number, number>>({})
  const [flash, setFlash] = useState<{ ok: boolean; msg: string } | null>(null)

  const [limitEnabled, setLimitEnabled] = useState(false)
  const [dailyLimit, setDailyLimit] = useState(0)
  const [perWindowLimit, setPerWindowLimit] = useState(0)

  // Add-user form state
  const [newUser, setNewUser] = useState('')
  const [newPw, setNewPw] = useState('')
  const [showNewPw, setShowNewPw] = useState(false)
  const [newRole, setNewRole] = useState<'staff' | 'admin'>('staff')
  const [newWinId, setNewWinId] = useState<string>('')

  // Per-row edit states
  const [assignDraft, setAssignDraft] = useState<Record<number, string>>({})
  const [pwDraft, setPwDraft] = useState<Record<number, string>>({})
  const [showRowPw, setShowRowPw] = useState<Record<number, boolean>>({})
  const [winNameDraft, setWinNameDraft] = useState<Record<number, string>>({})
  const [confirmState, setConfirmState] = useState<{
    title: string
    message: string
    confirmLabel: string
    onConfirm: () => void
  } | null>(null)

  const token = session?.token || ''

  const applyDashboard = useCallback((d: DashboardData) => {
    setUsers(d.users || [])
    setServedToday(d.served_today || 0)
    setCalledToday(d.called_today || 0)
    const pwMap: Record<number, number> = {}
    ;(d.per_window || []).forEach(r => {
      pwMap[r.window_id] = r.count
    })
    setPerWin(pwMap)
    if (d.limits) {
      setLimitEnabled(d.limits.enabled)
      setDailyLimit(d.limits.daily)
      setPerWindowLimit(d.limits.per_window)
    }
    setAssignDraft(prev => {
      const next = { ...prev }
      ;(d.users || []).forEach(u => {
        if (next[u.id] === undefined) next[u.id] = u.window_id ? String(u.window_id) : ''
      })
      return next
    })
    setWinNameDraft(prev => {
      const next = { ...prev }
      ;(d.windows || []).forEach(w => {
        if (next[w.id] === undefined) next[w.id] = w.name
      })
      return next
    })
  }, [])

  const loadDashboard = useCallback(async () => {
    if (!supabase || !token) return
    const { data, error } = await supabase.rpc('admin_dashboard', { p_token: token })
    if (error) {
      setFlash({
        ok: false,
        msg: `Admin RPC error: ${error.message}. Run the updated supabase/migration.sql in your Supabase SQL Editor.`,
      })
      return
    }
    const d = data as DashboardData
    if (!d.ok) {
      setFlash({ ok: false, msg: d.error || 'Could not load admin dashboard.' })
      return
    }
    applyDashboard(d)
  }, [applyDashboard, token])

  useEffect(() => {
    if (!supabase || !token) return
    let active = true
    supabase.rpc('admin_dashboard', { p_token: token }).then(({ data, error }) => {
      if (!active) return
      if (error) {
        setFlash({
          ok: false,
          msg: `Admin RPC error: ${error.message}. Run the updated supabase/migration.sql in your Supabase SQL Editor.`,
        })
        return
      }
      const d = data as DashboardData
      if (!d.ok) {
        setFlash({ ok: false, msg: d.error || 'Could not load admin dashboard.' })
        return
      }
      applyDashboard(d)
    })
    return () => {
      active = false
    }
  }, [applyDashboard, token])

  useEffect(() => {
    const loadLive = () => getStatus().then(d => setLiveWindows(d.windows)).catch(() => {})
    loadLive()
    const timer = window.setInterval(loadLive, 2000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 6000)
    return () => window.clearTimeout(t)
  }, [flash])

  if (!session || session.user.role !== 'admin') {
    return <Navigate to="/login" replace />
  }

  const runRpc = async (fn: string, params: Record<string, unknown>, onSuccess?: () => void) => {
    if (!supabase) return
    const { data, error } = await supabase.rpc(fn, { p_token: token, ...params })
    if (error) {
      setFlash({ ok: false, msg: error.message })
      return
    }
    const res = data as { ok: boolean; msg?: string; error?: string }
    if (!res.ok) {
      setFlash({ ok: false, msg: res.error || 'Action failed.' })
      return
    }
    if (res.msg) setFlash({ ok: true, msg: res.msg })
    onSuccess?.()
    loadDashboard()
    getStatus().then(d => setLiveWindows(d.windows)).catch(() => {})
  }

  const handleAssign = (e: FormEvent, userId: number) => {
    e.preventDefault()
    const val = assignDraft[userId] ?? ''
    runRpc('admin_assign_user', {
      p_user_id: userId,
      p_window_id: val ? Number(val) : null,
    })
  }

  const handleAddUser = (e: FormEvent) => {
    e.preventDefault()
    runRpc(
      'admin_add_user',
      {
        p_username: newUser,
        p_password: newPw,
        p_role: newRole,
        p_window_id: newRole === 'staff' && newWinId ? Number(newWinId) : null,
      },
      () => {
        setNewUser('')
        setNewPw('')
        setNewRole('staff')
        setNewWinId('')
      },
    )
  }

  const handleSetPassword = (e: FormEvent, userId: number) => {
    e.preventDefault()
    runRpc(
      'admin_set_password',
      {
        p_user_id: userId,
        p_password: pwDraft[userId] || '',
      },
      () => setPwDraft(prev => ({ ...prev, [userId]: '' })),
    )
  }

  const handleDeleteUser = (user: User) => {
    setConfirmState({
      title: 'Delete User?',
      message: `Are you sure you want to delete "${user.username}"? This action cannot be undone.`,
      confirmLabel: 'Yes, delete user',
      onConfirm: () => {
        setConfirmState(null)
        runRpc('admin_delete_user', { p_user_id: user.id })
      },
    })
  }

  const handleRenameWindow = (e: FormEvent, windowId: number) => {
    e.preventDefault()
    runRpc('admin_rename_window', {
      p_window_id: windowId,
      p_name: winNameDraft[windowId] || '',
    })
  }

  const handleSaveLimit = (e: FormEvent) => {
    e.preventDefault()
    runRpc('admin_save_limit', {
      p_enabled: limitEnabled,
      p_daily: dailyLimit,
      p_per_window: perWindowLimit,
    })
  }

  const handleResetToday = (e: FormEvent) => {
    e.preventDefault()
    setConfirmState({
      title: "Reset Today's Queue?",
      message: "This will delete ALL of today's tickets and restart queue numbers at 1. This cannot be undone.",
      confirmLabel: 'Yes, reset queue',
      onConfirm: () => {
        setConfirmState(null)
        runRpc('admin_reset_today', {})
      },
    })
  }

  const liveMap: Record<number, WindowStatus> = {}
  liveWindows.forEach(w => {
    liveMap[w.id] = w
  })

  const assignedMap: Record<number, string[]> = {}
  users.forEach(u => {
    if (u.window_id) {
      if (!assignedMap[u.window_id]) assignedMap[u.window_id] = []
      assignedMap[u.window_id].push(u.username)
    }
  })

  const servingCount = liveWindows.filter(w => w.state === 'busy').length
  const pct = dailyLimit > 0 ? Math.min(100, Math.round((calledToday / dailyLimit) * 100)) : 0

  const logout = () => {
    clearSession()
    navigate('/login')
  }

  return (
    <div className="awrap">
      {/* HEADER */}
      <div className="hdr">
        <div className="hdr-brand">
          <CleanLogo className="hdr-logo img" fallbackClassName="hdr-logo" fallbackIcon="settings" fallbackSize={30} />
          <div>
            <h1 className="hdr-title">Admin Panel</h1>
            <span className="hdr-sub">PCC Registrar Office</span>
          </div>
        </div>
        <div className="hdr-actions">
          <span className="who-pill">
            <Icon name="user" size={16} /> {session.user.username}
          </span>
          <Link className="btn gray sm" to="/reports">
            <Icon name="chart" size={16} /> Reports
          </Link>
          <Link className="btn gray sm" to="/">
            <Icon name="back" size={16} /> Menu
          </Link>
          <button type="button" className="btn gray sm" onClick={logout}>
            <Icon name="logout" size={16} /> Logout
          </button>
        </div>
      </div>

      {flash && <div className={`aflash ${flash.ok ? 'good' : 'badm'}`}>{flash.msg}</div>}

      {/* STATS */}
      <div className="astats">
        <div className="astat">
          <b>{liveWindows.length}</b>
          <span>Windows</span>
        </div>
        <div className="astat">
          <b>{users.length}</b>
          <span>Users</span>
        </div>
        <div className="astat">
          <b>{servingCount}</b>
          <span>Serving now</span>
        </div>
        <div className="astat">
          <b>{servedToday}</b>
          <span>Served today</span>
        </div>
      </div>

      <div className="agrid">
        {/* LEFT COLUMN: USERS + SERVING LIMIT */}
        <div className="acol">
          <div className="acard">
            <div className="atitle">
              <Icon name="user" size={20} /> Users &amp; assignments
            </div>

            {users.map(x => {
              const win = x.window_id ? liveMap[x.window_id] : undefined
              return (
                <div className="urow" key={x.id}>
                  <div className="uname">
                    <span className="av">{x.username.slice(0, 1).toUpperCase()}</span>
                    <span>
                      <b>{x.username}</b>
                      <em className={`role ${x.role}`}>{x.role}</em>
                    </span>
                  </div>

                  <div>
                    <span className="clabel">Assigned window</span>
                    {x.role === 'admin' ? (
                      <span className="wcell">All windows</span>
                    ) : (
                      <form className="inl" onSubmit={e => handleAssign(e, x.id)}>
                        <select
                          className="mini sel"
                          value={assignDraft[x.id] ?? ''}
                          onChange={e => setAssignDraft(prev => ({ ...prev, [x.id]: e.target.value }))}
                        >
                          <option value="">Unassigned</option>
                          {liveWindows.map(w => (
                            <option value={w.id} key={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                        <button className="btn sm" type="submit">
                          Assign
                        </button>
                      </form>
                    )}
                  </div>

                  <div>
                    <span className="clabel">Serving now</span>
                    {win ? (
                      <div className="srvline">
                        <b className="srv">{win.queue_no || '—'}</b>
                        <span className={`badge st ${win.state}`}>{win.state === 'busy' ? 'serving' : win.state}</span>
                      </div>
                    ) : (
                      <span className="mutd">—</span>
                    )}
                  </div>

                  <div className="actcell">
                    <details className="pw">
                      <summary className="btn gray sm">
                        <Icon name="key" size={16} /> Password
                      </summary>
                      <form className="inl pwform" onSubmit={e => handleSetPassword(e, x.id)}>
                        <div className="pw-wrap">
                          <input
                            className="mini"
                            type={showRowPw[x.id] ? 'text' : 'password'}
                            placeholder="New password (min 6)"
                            value={pwDraft[x.id] || ''}
                            onChange={e => setPwDraft(prev => ({ ...prev, [x.id]: e.target.value }))}
                            required
                          />
                          <button
                            type="button"
                            className="pw-eye"
                            onClick={() => setShowRowPw(prev => ({ ...prev, [x.id]: !prev[x.id] }))}
                            aria-label={showRowPw[x.id] ? 'Hide password' : 'Show password'}
                          >
                            <Icon name={showRowPw[x.id] ? 'eyeOff' : 'eye'} size={16} />
                          </button>
                        </div>
                        <button className="btn sm" type="submit">
                          Save
                        </button>
                      </form>
                    </details>
                    <button
                      type="button"
                      className="btn bad sm"
                      title="Delete user"
                      onClick={() => handleDeleteUser(x)}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              )
            })}

            <div className="asplit" />
            <div className="asub">Add a new user</div>
            <form className="addgrid" onSubmit={handleAddUser}>
              <input
                className="mini"
                placeholder="Username"
                value={newUser}
                onChange={e => setNewUser(e.target.value)}
                required
              />
              <div className="pw-wrap">
                <input
                  className="mini"
                  type={showNewPw ? 'text' : 'password'}
                  placeholder="Password (min 6)"
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="pw-eye"
                  onClick={() => setShowNewPw(v => !v)}
                  aria-label={showNewPw ? 'Hide password' : 'Show password'}
                >
                  <Icon name={showNewPw ? 'eyeOff' : 'eye'} size={16} />
                </button>
              </div>
              <select className="mini" value={newRole} onChange={e => setNewRole(e.target.value as 'staff' | 'admin')}>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
              <select
                className="mini"
                value={newWinId}
                disabled={newRole === 'admin'}
                onChange={e => setNewWinId(e.target.value)}
              >
                <option value="">No window yet</option>
                {liveWindows.map(w => (
                  <option value={w.id} key={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <button className="btn ok addbtn" type="submit">
                <Icon name="plus" size={18} /> Add user
              </button>
            </form>
          </div>

          <div className="acard">
            <div className="atitle">
              <Icon name="hash" size={20} /> Serving limit <span className="optag">Optional</span>
            </div>
            <form onSubmit={handleSaveLimit}>
              <div className="limtop">
                <div>
                  <b>Limit students served per day</b>
                  <small>When ON, windows stop calling once the limit is reached.</small>
                </div>
                <label className="sw">
                  <input type="checkbox" checked={limitEnabled} onChange={e => setLimitEnabled(e.target.checked)} />
                  <span />
                </label>
              </div>

              <div className="limgrid">
                <label className="limf">
                  <span className="clabel">Daily limit (all windows)</span>
                  <input
                    className="mini"
                    type="number"
                    min={0}
                    max={5000}
                    value={dailyLimit}
                    onChange={e => setDailyLimit(Number(e.target.value) || 0)}
                  />
                  <small>0 = no daily limit</small>
                </label>
                <label className="limf">
                  <span className="clabel">Limit per window</span>
                  <input
                    className="mini"
                    type="number"
                    min={0}
                    max={5000}
                    value={perWindowLimit}
                    onChange={e => setPerWindowLimit(Number(e.target.value) || 0)}
                  />
                  <small>0 = no limit per window</small>
                </label>
              </div>

              <div className="limprog">
                <div className="limlabel">
                  <span>Students called today</span>
                  <b>
                    {calledToday}
                    {dailyLimit > 0 ? ` / ${dailyLimit}` : ''}
                  </b>
                </div>
                {dailyLimit > 0 && (
                  <div className={`prog${calledToday >= dailyLimit ? ' full' : ''}`}>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>

              {perWindowLimit > 0 && (
                <div className="limchips">
                  {liveWindows.map(w => {
                    const c = perWin[w.id] || 0
                    return (
                      <span className={`lchip${c >= perWindowLimit ? ' full' : ''}`} key={w.id}>
                        {w.name}{' '}
                        <b>
                          {c}/{perWindowLimit}
                        </b>
                      </span>
                    )
                  })}
                </div>
              )}

              <button className="btn ok rbtn" type="submit">
                Save limit
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: WINDOWS + DANGER ZONE */}
        <div className="acol">
          <div className="acard">
            <div className="atitle">
              <Icon name="window" size={20} /> Windows
            </div>
            {liveWindows.map(w => (
              <div className="wblock" key={w.id}>
                <form className="winrow" onSubmit={e => handleRenameWindow(e, w.id)}>
                  <span className="wnumtag">{w.id}</span>
                  <input
                    className="mini grow"
                    value={winNameDraft[w.id] ?? w.name}
                    onChange={e => setWinNameDraft(prev => ({ ...prev, [w.id]: e.target.value }))}
                    required
                  />
                  <button className="btn gray sm" type="submit">
                    Rename
                  </button>
                </form>
                <div className="wmeta">
                  <span className="who2">
                    <Icon name="user" size={14} />
                    {assignedMap[w.id]?.length ? assignedMap[w.id].join(', ') : <em>No user assigned</em>}
                  </span>
                  <span className="srvmini">
                    Serving <b className="srv">{w.queue_no || '—'}</b>{' '}
                    <span className={`badge st ${w.state}`}>{w.state === 'busy' ? 'serving' : w.state}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="acard danger">
            <div className="atitle red">
              <Icon name="power" size={20} /> Danger zone
            </div>
            <p className="adesc">
              Clears all of today&apos;s tickets and starts the numbers again at 1. Use it for testing or a fresh start.
            </p>
            <form onSubmit={handleResetToday}>
              <button className="btn bad rbtn" type="submit">
                Reset today&apos;s queue
              </button>
            </form>
          </div>
        </div>
      </div>
      <ConfirmModal
        open={!!confirmState}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}

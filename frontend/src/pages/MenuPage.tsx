import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { Icon } from '../components/Icons'
import { useBodyClass } from '../hooks/useBodyClass'
import { clearSession, getStatus, readSession, refreshMe, useClock, type WindowStatus } from '../lib/queue'

export function MenuPage() {
  useBodyClass('school-bg menu-page')
  const [session, setSession] = useState(() => readSession())
  const [windows, setWindows] = useState<WindowStatus[]>([])
  const clock = useClock()

  useEffect(() => {
    const load = () => getStatus().then(d => setWindows(d.windows)).catch(() => {})
    load()
    const timer = window.setInterval(load, 3000)
    return () => window.clearInterval(timer)
  }, [])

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

  const logout = () => {
    clearSession()
    setSession(null)
  }

  return (
    <div className="mwrap">
      {/* HEADER */}
      <div className="mh">
        <div className="mh-brand">
          <CleanLogo className="mh-logo" fallbackClassName="mh-logo fb" fallbackIcon="landmark" fallbackSize={34} />
          <div className="mh-text">
            <h1 className="mh-title">QServe System</h1>
            <span className="mh-sub">PCC Registrar&apos;s Office</span>
          </div>
        </div>
        <div className="mclock">
          <b>
            {clock.time}
            <small>{clock.ampm}</small>
          </b>
          <span>{clock.date}</span>
        </div>
      </div>

      {/* ACCOUNT */}
      <div className="macct">
        {session ? (
          <>
            <span className="mwho">
              <Icon name="user" size={16} /> <b>{session.user.username}</b>
              <em>{session.user.role}</em>
            </span>
            <button type="button" className="mbtn ghost" onClick={logout}>
              <Icon name="logout" size={16} /> Logout
            </button>
          </>
        ) : (
          <Link className="mbtn" to="/login">
            <Icon name="user" size={16} /> Staff login
          </Link>
        )}
      </div>

      {/* SCREENS */}
      <div className="msec">Screens</div>
      <div className="mtiles">
        <Link className="mtile sky" to="/display">
          <span className="mico">
            <Icon name="monitor" size={28} />
          </span>
          <span className="mtx">
            <b>Public display</b>
            <span className="ms">Now-serving screen for the TV</span>
          </span>
          <span className="mgo">
            <Icon name="arrow" size={20} />
          </span>
        </Link>
        <Link className="mtile blue" to="/cards">
          <span className="mico">
            <Icon name="printer" size={28} />
          </span>
          <span className="mtx">
            <b>Number cards</b>
            <span className="ms">Print cards 1 to 500</span>
          </span>
          <span className="mgo">
            <Icon name="arrow" size={20} />
          </span>
        </Link>
      </div>

      {/* WINDOWS */}
      <div className="msec">Windows</div>
      <div className="mwins">
        {windows.map(w => {
          const isStaff = session?.user.role === 'staff'
          const allowed = !isStaff || session.user.window_id === w.id
          const stateLabel = !allowed
            ? 'Not assigned'
            : w.state === 'busy'
              ? `Serving #${w.queue_no}`
              : w.state === 'closed'
                ? 'Break Time'
                : 'Available'

          if (!allowed) {
            return (
              <div
                className={`mwin ${w.state}`}
                key={w.id}
                style={{ opacity: 0.6, cursor: 'not-allowed' }}
                title="Only your assigned window can be opened"
              >
                <i className="mlamp" />
                <span className="mwt">
                  <b>{w.name}</b>
                  <small>{stateLabel}</small>
                </span>
              </div>
            )
          }

          return (
            <Link className={`mwin ${w.state}`} to={`/window/${w.id}`} key={w.id}>
              <i className="mlamp" />
              <span className="mwt">
                <b>{w.name}</b>
                <small>{stateLabel}</small>
              </span>
            </Link>
          )
        })}
      </div>
      <div className="mleg">
        <span>
          <i className="mlamp available" />
          Available
        </span>
        <span>
          <i className="mlamp busy" />
          Serving
        </span>
        <span>
          <i className="mlamp closed" />
          Closed
        </span>
      </div>

      {session?.user.role === 'admin' && (
        <>
          <div className="msec">Admin</div>
          <div className="mtiles">
            <Link className="mtile navy" to="/admin">
              <span className="mico">
                <Icon name="settings" size={28} />
              </span>
              <span className="mtx">
                <b>Admin panel</b>
                <span className="ms">Users, windows, assignments</span>
              </span>
              <span className="mgo">
                <Icon name="arrow" size={20} />
              </span>
            </Link>
            <Link className="mtile blue" to="/reports">
              <span className="mico">
                <Icon name="chart" size={28} />
              </span>
              <span className="mtx">
                <b>Reports</b>
                <span className="ms">Queue statistics and CSV export</span>
              </span>
              <span className="mgo">
                <Icon name="arrow" size={20} />
              </span>
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

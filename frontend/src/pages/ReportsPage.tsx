import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { Icon } from '../components/Icons'
import { useBodyClass } from '../hooks/useBodyClass'
import { clearSession, readSession } from '../lib/queue'
import { supabase } from '../supabase'

type ReportSummary = {
  total: number
  done: number
  skipped: number
  pending: number
  pri: number
  avg_wait: number | null
  max_wait: number | null
  avg_svc: number | null
}

type WindowReport = { id: number; name: string; done: number; skipped: number; avg_svc: number | null }
type ServiceReport = { service: string; total: number; avg_wait: number | null; avg_svc: number | null }
type HourReport = { h: number; c: number }
type QueueCsvRow = {
  queue_date: string
  queue_no: number
  service: string
  priority: boolean
  status: string
  window_name: string | null
  created_at: string
  called_at: string | null
  finished_at: string | null
  wait_sec: number | null
  svc_sec: number | null
}

type ReportPayload = {
  ok: boolean
  error?: string
  summary: ReportSummary
  by_window: WindowReport[]
  by_service: ServiceReport[]
  hours: HourReport[]
  rows: QueueCsvRow[]
}

function fmtDuration(sec: number | null | undefined) {
  if (sec === null || sec === undefined || Number.isNaN(sec)) return '—'
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}m ${s % 60}s`
}

export function ReportsPage() {
  useBodyClass('reports-page', '/PCC-LOGO/registrar.png')
  const navigate = useNavigate()
  const [session] = useState(() => readSession())
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [report, setReport] = useState<ReportPayload | null>(null)
  const [error, setError] = useState('')

  const token = session?.token || ''

  const fetchReport = useCallback(
    async (f: string, t: string) => {
      if (!supabase || !token) return
      setError('')
      const { data, error: rpcError } = await supabase.rpc('admin_reports', {
        p_token: token,
        p_from: f,
        p_to: t,
      })
      if (rpcError) {
        setError(`Reports RPC error: ${rpcError.message}. Run the updated supabase/migration.sql in Supabase SQL Editor.`)
        return
      }
      const res = data as ReportPayload
      if (!res.ok) {
        setError(res.error || 'Could not load reports.')
        return
      }
      setReport(res)
    },
    [token],
  )

  useEffect(() => {
    if (!supabase || !token) return
    let active = true
    supabase
      .rpc('admin_reports', { p_token: token, p_from: from, p_to: to })
      .then(({ data, error: rpcError }) => {
        if (!active) return
        if (rpcError) {
          setError(
            `Reports RPC error: ${rpcError.message}. Run the updated supabase/migration.sql in Supabase SQL Editor.`,
          )
          return
        }
        const res = data as ReportPayload
        if (!res.ok) {
          setError(res.error || 'Could not load reports.')
          return
        }
        setReport(res)
      })
    return () => {
      active = false
    }
    // Initial load uses default today range
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  if (!session || session.user.role !== 'admin') {
    return <Navigate to="/login" replace />
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    fetchReport(from, to)
  }

  const handleExportCsv = () => {
    const rows = report?.rows || []
    const headers = [
      'Date',
      'Queue No',
      'Service',
      'Priority',
      'Status',
      'Window',
      'Created',
      'Called',
      'Finished',
      'Wait (sec)',
      'Service (sec)',
    ]
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [
      headers.map(esc).join(','),
      ...rows.map(r =>
        [
          r.queue_date,
          r.queue_no,
          r.service,
          r.priority ? 'Yes' : 'No',
          r.status,
          r.window_name || '',
          r.created_at,
          r.called_at || '',
          r.finished_at || '',
          r.wait_sec ?? '',
          r.svc_sec ?? '',
        ]
          .map(esc)
          .join(','),
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `queue_${from}_to_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const logout = () => {
    clearSession()
    navigate('/login')
  }

  const sum = report?.summary
  const hours = report?.hours || []
  const maxH = Math.max(1, ...hours.map(h => h.c))

  return (
    <div className="rwrap">
      <div className="hdr">
        <div className="hdr-brand">
          <CleanLogo className="hdr-logo img" fallbackClassName="hdr-logo" fallbackIcon="chart" fallbackSize={28} />
          <div>
            <h1 className="hdr-title">Queue Reports</h1>
            <span className="hdr-sub">PCC Registrar Office</span>
          </div>
        </div>
        <div className="hdr-actions">
          <span className="who-pill">
            <Icon name="user" size={16} /> {session.user.username}
          </span>
          <Link className="btn gray sm" to="/admin">
            <Icon name="settings" size={16} /> Admin
          </Link>
          <Link className="btn gray sm" to="/">
            <Icon name="back" size={16} /> Menu
          </Link>
          <button type="button" className="btn gray sm" onClick={logout}>
            <Icon name="logout" size={16} /> Logout
          </button>
        </div>
      </div>

      {error && (
        <div className="login-err" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      <form className="rfilter" onSubmit={handleSubmit}>
        <div className="rfilter-fields">
          <label className="rf-field">
            <span>From</span>
            <input className="txt" type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="rf-field">
            <span>To</span>
            <input className="txt" type="date" value={to} onChange={e => setTo(e.target.value)} />
          </label>
        </div>
        <div className="rfilter-acts">
          <button className="btn sm" type="submit">
            Show report
          </button>
          <button className="btn gray sm" type="button" onClick={handleExportCsv} disabled={!report}>
            Export CSV
          </button>
        </div>
      </form>

      <div className="rstats">
        <div className="rstat">
          <b>{sum?.total ?? 0}</b>
          <span>Tickets issued</span>
        </div>
        <div className="rstat">
          <b>{sum?.done ?? 0}</b>
          <span>Served</span>
        </div>
        <div className="rstat">
          <b>{sum?.skipped ?? 0}</b>
          <span>Skipped / no-show</span>
        </div>
        <div className="rstat">
          <b>{sum?.pri ?? 0}</b>
          <span>Priority lane</span>
        </div>
        <div className="rstat">
          <b>{fmtDuration(sum?.avg_wait)}</b>
          <span>Avg waiting time</span>
        </div>
        <div className="rstat">
          <b>{fmtDuration(sum?.max_wait)}</b>
          <span>Longest wait</span>
        </div>
        <div className="rstat">
          <b>{fmtDuration(sum?.avg_svc)}</b>
          <span>Avg service time</span>
        </div>
        <div className="rstat">
          <b>{sum?.pending ?? 0}</b>
          <span>Still pending</span>
        </div>
      </div>

      <div className="rgrid">
        <div className="rcard">
          <h2 className="rtitle">
            <Icon name="window" size={18} /> Per window
          </h2>
          <div className="rtable-wrap">
            <table>
              <thead>
                <tr>
                  <th>Window</th>
                  <th>Served</th>
                  <th>Skipped</th>
                  <th>Avg service time</th>
                </tr>
              </thead>
              <tbody>
                {(report?.by_window || []).length > 0 ? (
                  report!.by_window.map(r => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td>{r.done}</td>
                      <td>{r.skipped}</td>
                      <td>{fmtDuration(r.avg_svc)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="mut">
                      No window data for this range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rcard">
          <h2 className="rtitle">
            <Icon name="chart" size={18} /> Per service
          </h2>
          <div className="rtable-wrap">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Tickets</th>
                  <th>Avg wait</th>
                  <th>Avg service time</th>
                </tr>
              </thead>
              <tbody>
                {(report?.by_service || []).length > 0 ? (
                  report!.by_service.map(r => (
                    <tr key={r.service}>
                      <td>{r.service}</td>
                      <td>{r.total}</td>
                      <td>{fmtDuration(r.avg_wait)}</td>
                      <td>{fmtDuration(r.avg_svc)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="mut">
                      No data for this range.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="rcard">
        <h2 className="rtitle">
          <Icon name="chart" size={18} /> Busiest hours
        </h2>
        {hours.length > 0 ? (
          hours.map(r => (
            <div className="barrow" key={r.h}>
              <span>{String(r.h).padStart(2, '0')}:00</span>
              <div className="bartrack">
                <div className="bar" style={{ width: `${Math.max(4, Math.round((r.c / maxH) * 100))}%` }} />
              </div>
              <b>{r.c}</b>
            </div>
          ))
        ) : (
          <p className="mut" style={{ margin: 0 }}>
            No data for this range.
          </p>
        )}
      </div>
    </div>
  )
}

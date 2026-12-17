import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export type User = {
  id: number
  username: string
  role: 'admin' | 'staff'
  window_id: number | null
}

export type WindowStatus = {
  id: number
  name: string
  status: 'open' | 'closed'
  state: 'open' | 'closed' | 'busy' | 'available'
  queue_no: number | null
  called_at: number | null
}

const SESSION_KEY = 'qserve_session'

export function readSession(): { token: string; user: User } | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
  } catch {
    return null
  }
}

export function saveSession(token: string, user: User) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }))
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
}

export async function getStatus(): Promise<{ ok: boolean; windows: WindowStatus[]; next_no: number }> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.rpc('queue_status')
  if (error) throw error
  return data as { ok: boolean; windows: WindowStatus[]; next_no: number }
}

export async function refreshMe(token: string): Promise<{ ok: boolean; user?: User }> {
  if (!supabase) return { ok: false }
  const { data, error } = await supabase.rpc('get_me', { p_token: token })
  if (error) return { ok: false }
  const res = data as { ok: boolean; user?: User }
  if (res.ok && res.user) {
    saveSession(token, res.user)
  }
  return res
}

export function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  const parts = timeStr.split(/\s+/)
  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  return {
    time: parts[0] || '--:--',
    ampm: parts[1] || '',
    date: dateStr,
  }
}

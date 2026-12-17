import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { Icon } from '../components/Icons'
import { getStatus, useClock, type WindowStatus } from '../lib/queue'

const BELL_FILE = '/SOUND-EFFECTS/Announcement.mp3'
const BELL_VOLUME = 0.9
const LABEL: Record<string, string> = {
  available: 'Available',
  busy: 'Serving',
  calling: 'Calling',
  closed: 'Break Time',
}

export function DisplayPage() {
  const [windows, setWindows] = useState<WindowStatus[]>([])
  const [nextNo, setNextNo] = useState<number>(1)
  const [started, setStarted] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sndStatus, setSndStatus] = useState<{ ok: boolean; text: string }>({
    ok: true,
    text: 'Using sound: SOUND-EFFECTS/Announcement.mp3',
  })
  const [tickNow, setTickNow] = useState(() => Date.now())
  const [flashUntil, setFlashUntil] = useState<Record<number, number>>({})

  const clock = useClock()
  const soundOnRef = useRef(soundOn)
  useEffect(() => {
    soundOnRef.current = soundOn
  }, [soundOn])
  const ctxRef = useRef<AudioContext | null>(null)
  const fileAudioRef = useRef<HTMLAudioElement | null>(null)
  const fileOkRef = useRef(true)
  const chainRef = useRef(Promise.resolve())
  const seenRef = useRef<Record<number, string>>({})
  const peekTimerRef = useRef<number | undefined>(undefined)

  // Manage body classes: tv school-bg, idle, fs, showmenu
  useEffect(() => {
    document.body.className = 'tv school-bg'
    return () => {
      document.body.className = ''
      document.body.style.removeProperty('--n')
    }
  }, [])

  useEffect(() => {
    document.body.style.setProperty('--n', String(windows.length || 5))
  }, [windows.length])

  // Idle cursor/gear hiding
  useEffect(() => {
    let idleT: number | undefined
    const wake = () => {
      document.body.classList.remove('idle')
      window.clearTimeout(idleT)
      idleT = window.setTimeout(() => document.body.classList.add('idle'), 3000)
    }
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart'] as const
    events.forEach(ev => document.addEventListener(ev, wake))
    wake()
    return () => {
      window.clearTimeout(idleT)
      events.forEach(ev => document.removeEventListener(ev, wake))
    }
  }, [])

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      document.body.classList.toggle('fs', !!document.fullscreenElement)
      setMenuOpen(false)
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const unlockAudio = useCallback((primeSilent = true) => {
    if (!ctxRef.current) {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        ctxRef.current = new AudioCtx()
      } catch {
        // ignore
      }
    }
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {})
    }
    if (!fileAudioRef.current) {
      const a = new Audio(BELL_FILE)
      a.preload = 'auto'
      a.volume = BELL_VOLUME
      a.addEventListener('error', () => {
        fileOkRef.current = false
        setSndStatus({
          ok: false,
          text: 'Could not play Announcement.mp3. Using backup chime.',
        })
      })
      a.load()
      if (primeSilent) {
        a.muted = true
        a.play()
          .then(() => {
            a.pause()
            a.currentTime = 0
            a.muted = false
          })
          .catch(() => {
            a.muted = false
          })
      }
      fileAudioRef.current = a
    }
  }, [])

  const fallbackBell = useCallback(() => {
    const ctx = ctxRef.current
    if (!ctx) return
    const tone = (freq: number, t0: number, dur: number, vol: number) => {
      ;[1, 2, 3, 4.2].forEach((m, i) => {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'sine'
        o.frequency.value = freq * m
        const v = vol / (i * 1.7 + 1)
        g.gain.setValueAtTime(0.0001, t0)
        g.gain.exponentialRampToValueAtTime(v, t0 + 0.012)
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
        o.connect(g)
        g.connect(ctx.destination)
        o.start(t0)
        o.stop(t0 + dur + 0.05)
      })
    }
    const t = ctx.currentTime + 0.03
    tone(784.0, t, 1.5, 0.38 * BELL_VOLUME)
    tone(622.25, t + 0.5, 2.0, 0.38 * BELL_VOLUME)
  }, [])

  const speak = useCallback((text: string) => {
    return new Promise<void>(resolve => {
      if (!soundOnRef.current || !window.speechSynthesis) {
        resolve()
        return
      }
      const u = new SpeechSynthesisUtterance(text)
      u.rate = 0.9
      u.volume = BELL_VOLUME
      let done = false
      const finish = () => {
        if (!done) {
          done = true
          resolve()
        }
      }
      u.onend = finish
      u.onerror = finish
      window.setTimeout(finish, 12000)
      window.speechSynthesis.speak(u)
    })
  }, [])

  const sequence = useCallback(
    (text: string) => {
      return new Promise<void>(resolve => {
        if (!soundOnRef.current) {
          resolve()
          return
        }
        let voiceStarted = false
        const startVoice = () => {
          if (voiceStarted) return
          voiceStarted = true
          speak(text).then(resolve)
        }
        const a = fileAudioRef.current
        if (a && fileOkRef.current) {
          const cleanup = () => {
            a.ontimeupdate = null
            a.onended = null
            a.onerror = null
          }
          a.ontimeupdate = () => {
            if (
              Number.isFinite(a.duration) &&
              a.duration > 0 &&
              a.duration - a.currentTime <= Math.min(1.5, a.duration * 0.25)
            ) {
              startVoice()
            }
          }
          a.onended = () => {
            cleanup()
            startVoice()
          }
          a.onerror = () => {
            cleanup()
            fileOkRef.current = false
            startVoice()
          }
          a.currentTime = 0
          a.play().catch(() => {
            cleanup()
            fileOkRef.current = false
            startVoice()
          })
          return
        }
        fallbackBell()
        window.setTimeout(startVoice, 1500)
      })
    },
    [fallbackBell, speak],
  )

  const announce = useCallback(
    (no: number, name: string) => {
      chainRef.current = chainRef.current
        .then(() => sequence(`Number ${no}, please proceed to ${name}`))
        .then(() => new Promise<void>(r => window.setTimeout(r, 600)))
    },
    [sequence],
  )

  const testBell = useCallback(() => {
    unlockAudio(false)
    chainRef.current = chainRef.current.then(() => sequence('Number 12, please proceed to Window 3'))
  }, [sequence, unlockAudio])

  const toggleSound = useCallback(() => {
    setSoundOn(prev => {
      const next = !prev
      if (!next && window.speechSynthesis) window.speechSynthesis.cancel()
      return next
    })
  }, [])

  const toggleFS = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      document.documentElement.requestFullscreen().catch(() => {})
    }
  }, [])

  const peekMenu = useCallback(() => {
    document.body.classList.add('showmenu')
    setMenuOpen(true)
    window.clearTimeout(peekTimerRef.current)
    peekTimerRef.current = window.setTimeout(() => {
      document.body.classList.remove('showmenu')
      setMenuOpen(false)
    }, 6000)
  }, [])

  const startTV = useCallback(async () => {
    unlockAudio(false)
    setStarted(true)
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      // ignore
    }
    try {
      if (navigator.wakeLock) await navigator.wakeLock.request('screen')
    } catch {
      // ignore
    }
    const a = fileAudioRef.current
    if (soundOnRef.current && a && fileOkRef.current) {
      a.muted = false
      a.currentTime = 0
      a.play().catch(() => {})
    } else if (soundOnRef.current) {
      fallbackBell()
    }
  }, [fallbackBell, unlockAudio])

  // Keyboard shortcuts + dblclick fullscreen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'f') toggleFS()
      if (k === 'm') toggleSound()
      if (k === 'b') testBell()
      if (k === 's') peekMenu()
      if (k === 'enter' && !started) startTV()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('dblclick', toggleFS)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('dblclick', toggleFS)
    }
  }, [peekMenu, startTV, started, testBell, toggleFS, toggleSound])

  // Poll queue status every 2 seconds
  useEffect(() => {
    const load = async () => {
      try {
        const d = await getStatus()
        const now = Date.now()
        const newFlashes: Record<number, number> = {}
        d.windows.forEach(w => {
          const key = w.queue_no ? `${w.queue_no}-${w.called_at}` : ''
          if (key && seenRef.current[w.id] !== undefined && seenRef.current[w.id] !== key) {
            newFlashes[w.id] = now + 8000
            window.setTimeout(() => setTickNow(Date.now()), 8100)
            announce(w.queue_no!, w.name)
          }
          seenRef.current[w.id] = key
        })
        if (Object.keys(newFlashes).length > 0) {
          setFlashUntil(prev => ({ ...prev, ...newFlashes }))
        }
        setWindows(d.windows)
        setNextNo(d.next_no)
        setTickNow(now)
      } catch {
        // ignore transient poll errors
      }
    }
    load()
    const timer = window.setInterval(load, 2000)
    return () => window.clearInterval(timer)
  }, [announce])

  return (
    <>
      {/* START SCREEN */}
      {!started && (
        <div id="start">
          <CleanLogo
            className="tv-logo img big-logo"
            fallbackClassName="tv-logo"
            fallbackIcon="monitor"
            fallbackSize={64}
          />
          <h1>PCC Registrar Queue Display</h1>
          <p>Click once to start fullscreen and turn on the announcement sound</p>
          <button type="button" className="btn ok" onClick={startTV}>
            <Icon name="monitor" size={28} /> Start TV Display
          </button>
          <p style={{ fontSize: 'min(1.4vw,2.2vh)' }}>
            Tips: <b>F</b> fullscreen · <b>M</b> mute · <b>B</b> test sound · <b>S</b> show settings
          </p>
        </div>
      )}

      {/* HEADER */}
      <div className="tv-head">
        <div className="tv-brand">
          <CleanLogo className="tv-logo img" fallbackClassName="tv-logo" fallbackIcon="landmark" fallbackSize={40} />
          <div>
            <h1 className="tv-title">PCC Registrar&apos;s Office</h1>
            <p className="tv-sub">Now Serving</p>
          </div>
        </div>
        <div className="tv-clock">
          <b>
            {clock.time}
            <small>{clock.ampm}</small>
          </b>
          <span>{clock.date}</span>
        </div>
      </div>

      {/* WINDOWS (one line) */}
      <div className="grid windows" id="wins">
        {windows.map(w => {
          const calling = w.state === 'busy' && tickNow < (flashUntil[w.id] || 0)
          const shown = calling ? 'calling' : w.state
          const cls = `card win ${w.state}${calling ? ' calling' : ''}`
          return (
            <div className={cls} key={w.id}>
              <div className="lamp">
                <i className="bulb" />
              </div>
              <h2>{w.name}</h2>
              <div className="big">{w.state === 'closed' ? 'CLOSED' : w.queue_no || '—'}</div>
              <span className="stxt">{LABEL[shown] || shown}</span>
            </div>
          )
        })}
      </div>

      {/* FOOTER */}
      <div className="card tv-foot">
        <div className="tv-next">
          <span className="lbl">Next number</span>
          <span className="big">{nextNo}</span>
        </div>
        <div className="tv-legend">
          <span className="lg available">
            <i className="dot available" />
            <div className="lgt">
              <b>Available</b>
              <small>Ready</small>
            </div>
          </span>
          <span className="lg busy">
            <i className="dot busy" />
            <div className="lgt">
              <b>Serving</b>
              <small>In service</small>
            </div>
          </span>
          <span className="lg calling">
            <i className="dot calling" />
            <div className="lgt">
              <b>Calling</b>
              <small>Proceed now</small>
            </div>
          </span>
          <span className="lg closed">
            <i className="dot closed" />
            <div className="lgt">
              <b>Closed</b>
              <small>Break time</small>
            </div>
          </span>
        </div>
      </div>

      {/* SETTINGS MENU */}
      <button type="button" className="btn gray gear" onClick={() => setMenuOpen(o => !o)} title="Settings">
        <Icon name="settings" size={22} />
      </button>
      <div className={`card menu-pop${menuOpen ? ' open' : ''}`} id="menuPop">
        <div className="ttl">Display settings</div>
        <div id="sndStatus" className={sndStatus.ok ? 'ok' : 'bad'}>
          {sndStatus.text}
        </div>
        <button type="button" className="btn gray sm" onClick={testBell}>
          <Icon name="megaphone" size={16} /> Test sound + voice
        </button>
        <button type="button" className="btn gray sm" onClick={toggleSound}>
          <Icon name="volume" size={16} /> Sound: {soundOn ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          className="btn gray sm"
          onClick={() => {
            toggleFS()
            setMenuOpen(false)
          }}
        >
          <Icon name="monitor" size={16} /> Fullscreen
        </button>
        <Link className="btn gray sm" to="/">
          <Icon name="back" size={16} /> Back to menu
        </Link>
      </div>
    </>
  )
}

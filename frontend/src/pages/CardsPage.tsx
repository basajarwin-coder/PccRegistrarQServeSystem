import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { CleanLogo } from '../components/CleanLogo'
import { useBodyClass } from '../hooks/useBodyClass'

const MAX_NO = 500
const LAYOUT = {
  s: [4, 7],
  m: [3, 5],
  l: [2, 3],
} as const

const PAPER_SIZES = {
  short: { label: 'Short', sub: '8.5 × 11 in', w: '215.9mm', h: '279.4mm', pageCss: 'letter' },
  a4: { label: 'A4', sub: '210 × 297 mm', w: '210mm', h: '297mm', pageCss: 'A4' },
  long: { label: 'Long', sub: '8.5 × 13 in', w: '215.9mm', h: '330.2mm', pageCss: '215.9mm 330.2mm' },
} as const

const WORD_SCALES = {
  sm: 0.85,
  md: 1,
  lg: 1.2,
} as const

export function CardsPage() {
  useBodyClass('cards-page')
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(100)
  const [size, setSize] = useState<'s' | 'm' | 'l'>('s')
  const [paper, setPaper] = useState<'short' | 'a4' | 'long'>('a4')
  const [textSize, setTextSize] = useState<'sm' | 'md' | 'lg'>('md')
  const [headerText, setHeaderText] = useState("PCC Registrar's Office")
  const [note, setNote] = useState('Please wait for your number to be called. Thank you!')
  const [showNote, setShowNote] = useState(true)
  const [showLogo, setShowLogo] = useState(true)
  const [bw, setBw] = useState(false)

  const lo = Math.min(from, to)
  const hi = Math.max(from, to)
  const [cols, rows] = LAYOUT[size]
  const per = cols * rows
  const total = Math.max(0, hi - lo + 1)
  const numbers = Array.from({ length: total }, (_, i) => lo + i)
  const pages = Array.from({ length: Math.ceil(numbers.length / per) }, (_, i) =>
    numbers.slice(i * per, i * per + per),
  )

  const activePaper = PAPER_SIZES[paper]
  const textScale = WORD_SCALES[textSize]

  const setRange = (a: number, b: number) => {
    setFrom(a)
    setTo(b)
  }

  return (
    <>
      <style>{`@media print { @page { size: ${activePaper.pageCss}; margin: 0; } }`}</style>

      <div className="tools">
        <div className="bar">
          <div className="l">
            <CleanLogo className="bar-logo" fallbackClassName="bar-logo fb" fallbackIcon="printer" fallbackSize={28} />
            <div className="bar-text">
              <h1>Number Cards</h1>
              <span className="pill">PCC Registrar&apos;s Office</span>
            </div>
          </div>
          <div className="stat">
            <b>{total}</b>
            <span>
              {pages.length} page{pages.length > 1 ? 's' : ''} · {per} per page
            </span>
          </div>
        </div>

        <form className="opts" onSubmit={e => e.preventDefault()}>
          <div className="grid">
            <div>
              <span className="lab">Number range</span>
              <div className="range">
                <input
                  className="in"
                  type="number"
                  min={1}
                  max={MAX_NO}
                  value={from}
                  onChange={e => setFrom(Math.max(1, Math.min(MAX_NO, Number(e.target.value) || 1)))}
                />
                <span>to</span>
                <input
                  className="in"
                  type="number"
                  min={1}
                  max={MAX_NO}
                  value={to}
                  onChange={e => setTo(Math.max(1, Math.min(MAX_NO, Number(e.target.value) || 1)))}
                />
              </div>
            </div>

            <div>
              <span className="lab">Paper / PDF size</span>
              <div className="sizes">
                {(['short', 'a4', 'long'] as const).map(p => (
                  <div key={p}>
                    <input
                      type="radio"
                      name="paper"
                      id={`pp-${p}`}
                      value={p}
                      checked={paper === p}
                      onChange={() => setPaper(p)}
                    />
                    <label htmlFor={`pp-${p}`}>
                      <b>{PAPER_SIZES[p].label}</b>
                      <small>{PAPER_SIZES[p].sub}</small>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid">
            <div>
              <span className="lab">Card size</span>
              <div className="sizes">
                <div>
                  <input type="radio" name="size" id="sz1" value="s" checked={size === 's'} onChange={() => setSize('s')} />
                  <label htmlFor="sz1">
                    <b>Small</b>
                    <small>28 per page</small>
                  </label>
                </div>
                <div>
                  <input type="radio" name="size" id="sz2" value="m" checked={size === 'm'} onChange={() => setSize('m')} />
                  <label htmlFor="sz2">
                    <b>Medium</b>
                    <small>15 per page</small>
                  </label>
                </div>
                <div>
                  <input type="radio" name="size" id="sz3" value="l" checked={size === 'l'} onChange={() => setSize('l')} />
                  <label htmlFor="sz3">
                    <b>Large</b>
                    <small>6 per page</small>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <span className="lab">Words size to print</span>
              <div className="sizes">
                <div>
                  <input
                    type="radio"
                    name="textSize"
                    id="ts-sm"
                    value="sm"
                    checked={textSize === 'sm'}
                    onChange={() => setTextSize('sm')}
                  />
                  <label htmlFor="ts-sm">
                    <b>Small</b>
                    <small>Compact text</small>
                  </label>
                </div>
                <div>
                  <input
                    type="radio"
                    name="textSize"
                    id="ts-md"
                    value="md"
                    checked={textSize === 'md'}
                    onChange={() => setTextSize('md')}
                  />
                  <label htmlFor="ts-md">
                    <b>Normal</b>
                    <small>Standard</small>
                  </label>
                </div>
                <div>
                  <input
                    type="radio"
                    name="textSize"
                    id="ts-lg"
                    value="lg"
                    checked={textSize === 'lg'}
                    onChange={() => setTextSize('lg')}
                  />
                  <label htmlFor="ts-lg">
                    <b>Large</b>
                    <small>Easier to read</small>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="row2">
            <div className="words-grid">
              <div>
                <label className="lab" htmlFor="headerText">
                  Card title
                </label>
                <input
                  className="in"
                  id="headerText"
                  maxLength={40}
                  value={headerText}
                  onChange={e => setHeaderText(e.target.value)}
                  placeholder="PCC Registrar's Office"
                />
              </div>
              <div>
                <label className="lab" htmlFor="note">
                  Note on each card (optional)
                </label>
                <input
                  className="in"
                  id="note"
                  maxLength={100}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Type a short note to print on every card"
                />
              </div>
            </div>
            <div>
              <span className="lab">Print options</span>
              <div className="tg">
                <label>
                  <input type="checkbox" checked={showNote} onChange={e => setShowNote(e.target.checked)} /> Print note
                </label>
                <label>
                  <input type="checkbox" checked={showLogo} onChange={e => setShowLogo(e.target.checked)} /> PCC logo
                </label>
                <label>
                  <input type="checkbox" checked={bw} onChange={e => setBw(e.target.checked)} /> Ink saver (B&amp;W)
                </label>
              </div>
            </div>
          </div>

          <div className="chips">
            <span className="t">Quick range</span>
            <button type="button" className="chip" onClick={() => setRange(1, 100)}>
              1 – 100
            </button>
            <button type="button" className="chip" onClick={() => setRange(101, 200)}>
              101 – 200
            </button>
            <button type="button" className="chip" onClick={() => setRange(201, 300)}>
              201 – 300
            </button>
            <button type="button" className="chip" onClick={() => setRange(301, 400)}>
              301 – 400
            </button>
            <button type="button" className="chip" onClick={() => setRange(401, 500)}>
              401 – 500
            </button>
            <button type="button" className="chip" onClick={() => setRange(1, 500)}>
              All 1 – 500
            </button>
          </div>

          <div className="act">
            <button type="button" className="btn print" onClick={() => window.print()}>
              Print / Save PDF
            </button>
            <Link className="btn ghost" to="/">
              Back to menu
            </Link>
          </div>
          <p className="hint">
            Print tip: choose paper size <b>{activePaper.label}</b> ({activePaper.sub}), margins <b>None</b>, scale{' '}
            <b>100%</b>, then cut along the dashed lines.
          </p>
        </form>
      </div>

      <div className="sheets">
        {pages.map((page, index) => (
          <div
            className={`sheet ${size}${bw ? ' bw' : ''}`}
            style={
              {
                '--cols': cols,
                '--rows': rows,
                '--pw': activePaper.w,
                '--ph': activePaper.h,
                '--ts': textScale,
              } as CSSProperties
            }
            key={index}
          >
            {page.map(nn => (
              <div className="card" key={nn}>
                <div className="band">
                  {showLogo && <img src="/PCC-LOGO/PCC.png" alt="" />}
                  <span>{headerText || "PCC Registrar's Office"}</span>
                </div>
                <div className="mid">
                  <div className="lbl">Your number</div>
                  <div className="no">{nn}</div>
                </div>
                {showNote && <div className="note">{note}</div>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

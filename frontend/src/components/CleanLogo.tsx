import { useState } from 'react'
import { Icon, type IconName } from './Icons'

const LOGO_TOLERANCE = 50
const LOGO_URL = '/PCC-LOGO/PCC.png'

function stripLogoBg(img: HTMLImageElement) {
  try {
    const w = img.naturalWidth
    const h = img.naturalHeight
    if (!w || !h) return
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d', { willReadFrequently: true })
    if (!x) return
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, w, h)
    const p = d.data
    if (p[3] < 10) return
    const r0 = p[0]
    const g0 = p[1]
    const b0 = p[2]
    const close = (i: number) => Math.hypot(p[i] - r0, p[i + 1] - g0, p[i + 2] - b0) < LOGO_TOLERANCE
    const seen = new Uint8Array(w * h)
    const stack: number[] = []
    const push = (px: number, py: number) => {
      const k = py * w + px
      if (!seen[k] && close(k * 4)) {
        seen[k] = 1
        stack.push(k)
      }
    }
    for (let i = 0; i < w; i++) {
      push(i, 0)
      push(i, h - 1)
    }
    for (let j = 0; j < h; j++) {
      push(0, j)
      push(w - 1, j)
    }
    while (stack.length) {
      const k = stack.pop()!
      const px = k % w
      const py = (k / w) | 0
      p[k * 4 + 3] = 0
      if (px > 0) push(px - 1, py)
      if (px < w - 1) push(px + 1, py)
      if (py > 0) push(px, py - 1)
      if (py < h - 1) push(px, py + 1)
    }
    x.putImageData(d, 0, 0)
    img.src = c.toDataURL('image/png')
    img.style.mixBlendMode = 'normal'
  } catch {
    // Fallback to CSS mix-blend-mode if canvas is blocked
  }
}

export function CleanLogo({
  className,
  imgClassName,
  fallbackClassName,
  fallbackIcon = 'landmark',
  fallbackSize = 34,
  style,
}: {
  className?: string
  imgClassName?: string
  fallbackClassName?: string
  fallbackIcon?: IconName
  fallbackSize?: number
  style?: React.CSSProperties
}) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div className={fallbackClassName || className} style={style}>
        <Icon name={fallbackIcon} size={fallbackSize} />
      </div>
    )
  }

  return (
    <div className={className} style={style}>
      <img
        className={imgClassName}
        src={LOGO_URL}
        alt="PCC"
        onLoad={e => {
          const img = e.currentTarget
          if (!img.dataset.done) {
            img.dataset.done = '1'
            stripLogoBg(img)
          }
        }}
        onError={() => setFailed(true)}
      />
    </div>
  )
}

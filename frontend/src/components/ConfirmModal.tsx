import { useEffect } from 'react'
import { Icon } from './Icons'

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div className="cmodal-backdrop" onClick={onCancel} role="dialog" aria-modal="true" aria-labelledby="cmodal-title">
      <div className="cmodal-card" onClick={e => e.stopPropagation()}>
        <div className="cmodal-ico">
          <Icon name="power" size={26} />
        </div>
        <h3 id="cmodal-title" className="cmodal-title">
          {title}
        </h3>
        <p className="cmodal-msg">{message}</p>
        <div className="cmodal-actions">
          <button type="button" className="btn gray" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="btn bad" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

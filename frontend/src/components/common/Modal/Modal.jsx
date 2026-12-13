import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../Icon/Icon.jsx'
import styles from './Modal.module.css'

const TONES = ['warn', 'primary', 'danger']
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon = 'info',
  tone = 'primary',
  children,
  footer,
}) {
  const titleId = useId()
  const subtitleId = useId()
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)

  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    if (!open) return undefined

    const previousActive = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const dialog = dialogRef.current
    const focusables = dialog ? Array.from(dialog.querySelectorAll(FOCUSABLE)) : []
    const focusTarget = focusables[0] ?? dialog
    focusTarget?.focus?.()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current?.()
        return
      }

      if (event.key !== 'Tab' || !dialog) return

      const items = Array.from(dialog.querySelectorAll(FOCUSABLE))
      if (!items.length) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousActive instanceof HTMLElement) previousActive.focus()
    }
  }, [open])

  if (!open) return null

  const resolvedTone = TONES.includes(tone) ? tone : 'primary'

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeRef.current?.()
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className={styles.head}>
          <span className={`${styles.icon} ${styles[resolvedTone]}`} aria-hidden="true">
            <Icon name={icon} />
          </span>
          <div className={styles.heading}>
            <h2 className={styles.title} id={titleId}>
              {title}
            </h2>
            {subtitle && (
              <p className={styles.subtitle} id={subtitleId}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={() => closeRef.current?.()}
            aria-label="Закрыть окно"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.foot}>{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export default Modal

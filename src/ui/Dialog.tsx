import { type ReactNode, useEffect, useRef } from 'react'
import './dialog.css'

interface DialogProps {
  labelledBy: string
  className?: string
  onClose: () => void
  children: ReactNode
}

/** A window over the page. Escape closes it, and focus returns to where it was. */
export function Dialog({ labelledBy, className = '', onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // Otherwise the first radio button gets focus, even when another one is chosen.
    if (document.activeElement?.matches('input[type=radio]')) dialog.querySelector<HTMLInputElement>('input:checked')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      {children}
    </dialog>
  )
}

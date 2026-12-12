import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    node.focus({ preventScroll: true })
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sheet-inner">
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-button ring" aria-label="Close panel" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

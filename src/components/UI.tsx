import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return <header className="page-header">
    <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1></div>
    {action}
  </header>
}

export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className={`modal-sheet ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-handle" />
      <div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="关闭"><X size={20} /></button></div>
      <div className="modal-content">{children}</div>
    </section>
  </div>
}

export function EmptyState({ icon, title, detail, action }: { icon?: ReactNode; title: string; detail: string; action?: ReactNode }) {
  return <div className="empty-state">{icon && <div className="empty-icon">{icon}</div>}<h3>{title}</h3><p>{detail}</p>{action}</div>
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (value: T) => void; options: { value: T; label: string }[] }) {
  return <div className="segmented">{options.map((option) => <button key={option.value} className={value === option.value ? 'active' : ''} onClick={() => onChange(option.value)}>{option.label}</button>)}</div>
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

/** 应用内确认弹层：不使用浏览器原生 confirm，避免在 PWA / 内嵌预览中被静默拦截 */
export function ConfirmDialog({ title, detail, confirmLabel = '确定', cancelLabel = '取消', danger = false, onConfirm, onCancel }: {
  title: string
  detail: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return <Modal title={title} onClose={onCancel}>
    <div className="confirm-dialog">
      <p className="muted-text">{detail}</p>
      <button className={`primary-button full-width ${danger ? 'danger-button' : ''}`} onClick={onConfirm}>{confirmLabel}</button>
      <button className="secondary-button full-width" onClick={onCancel}>{cancelLabel}</button>
    </div>
  </Modal>
}

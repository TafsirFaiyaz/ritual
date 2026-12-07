import { Modal } from './Modal'
import { useApp } from '../state/AppContext'

export function ConfirmDialog() {
  const { confirm, resolveConfirm } = useApp()
  if (!confirm) return null
  return (
    <Modal open onClose={() => resolveConfirm(false)} label={confirm.title} className="confirm">
      <div className="confirm__body">
        <p className="eyebrow">A careful moment</p>
        <h2 className="confirm__title">{confirm.title}</h2>
        <p className="confirm__text">{confirm.body}</p>
      </div>
      <div className="confirm__actions">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => resolveConfirm(false)}
        >
          {confirm.cancelLabel ?? 'Cancel'}
        </button>
        <button
          type="button"
          className={`btn ${confirm.tone === 'danger' ? 'btn--danger' : 'btn--primary'}`}
          onClick={() => resolveConfirm(true)}
          autoFocus
        >
          {confirm.confirmLabel ?? 'Confirm'}
        </button>
      </div>
    </Modal>
  )
}

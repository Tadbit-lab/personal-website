import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { gameSocket } from '../multiplayer/GameSocket'

interface WarningPayload {
  message: string
  sentAt?: string
}

export default function AdminDirectWarning() {
  const { currentUser } = useAuth()
  const [warning, setWarning] = useState<WarningPayload | null>(null)

  useEffect(() => {
    if (!currentUser) return
    const socket = gameSocket.connect()
    const handleWarning = (payload: WarningPayload) => setWarning(payload)
    socket.on('admin_direct_warning', handleWarning)
    void gameSocket.registerPlayerPresence().catch((error: unknown) => {
      console.warn('Could not register authenticated player presence for direct notices:', error)
    })
    return () => { socket.off('admin_direct_warning', handleWarning) }
  }, [currentUser])

  if (!currentUser || !warning) return null
  return (
    <div className="admin-warning-backdrop" role="presentation">
      <section className="admin-warning-modal" role="alertdialog" aria-modal="true" aria-labelledby="admin-warning-title">
        <span className="admin-eyebrow">DIRECT ADMIN NOTICE</span>
        <h2 id="admin-warning-title">ADMIN NOTICE</h2>
        <p>{warning.message}</p>
        {warning.sentAt && <time dateTime={warning.sentAt}>{new Date(warning.sentAt).toLocaleString()}</time>}
        <button type="button" className="admin-control-button" onClick={() => setWarning(null)} autoFocus>Understood</button>
      </section>
    </div>
  )
}

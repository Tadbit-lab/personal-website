import React, { useState, useEffect, useRef } from 'react'
import { MessageSquare, X } from 'lucide-react'

interface ChatDrawerProps {
  messages: string[]
  title?: string
  className?: string
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  messages,
  title = 'TACTICAL LOG',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [readCount, setReadCount] = useState(messages.length)
  const listEndRef = useRef<HTMLDivElement | null>(null)

  const unreadCount = isOpen ? 0 : Math.max(0, messages.length - readCount)

  const handleOpen = () => {
    setIsOpen(true)
    setReadCount(messages.length)
  }

  const handleClose = () => {
    setIsOpen(false)
    setReadCount(messages.length)
  }

  useEffect(() => {
    if (isOpen) {
      setReadCount(messages.length)
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [isOpen, messages.length])

  return (
    <>
      {/* Trigger Button with Unread Badge */}
      <button
        type="button"
        className={`whot-chat-drawer-trigger ${unreadCount > 0 ? 'has-unread' : ''} ${className}`}
        onClick={isOpen ? handleClose : handleOpen}
        aria-label={`Open turn log (${unreadCount} unread)`}
        title="Tactical Action Log"
      >
        <MessageSquare size={16} />
        <span className="whot-chat-trigger-label">LOG</span>
        {unreadCount > 0 && (
          <span className="whot-chat-unread-badge" aria-label={`${unreadCount} unread messages`}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="whot-chat-backdrop"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      {/* Slide-out Drawer */}
      <aside
        className={`whot-chat-drawer-panel ${isOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="whot-chat-drawer-header">
          <div className="whot-chat-drawer-title-group">
            <span className="whot-chat-drawer-status-dot" aria-hidden="true" />
            <span className="whot-chat-drawer-title">{title}</span>
            <span className="whot-chat-drawer-count">{messages.length} ENTRIES</span>
          </div>
          <button
            type="button"
            className="whot-chat-drawer-close"
            onClick={handleClose}
            aria-label="Close tactical log"
          >
            <X size={16} />
          </button>
        </div>

        <div className="whot-chat-drawer-body">
          {messages.length === 0 ? (
            <div className="whot-chat-empty">Awaiting tactical match events...</div>
          ) : (
            <ul className="whot-chat-messages-list">
              {messages.map((msg, index) => {
                const isReaction = msg.includes(': ')
                const isTurnHeader = msg.toLowerCase().includes('turn') || msg.toLowerCase().includes('round')
                const isWarning = msg.toLowerCase().includes('draw') || msg.toLowerCase().includes('penalty') || msg.toLowerCase().includes('last card')

                return (
                  <li
                    key={`${index}-${msg.slice(0, 15)}`}
                    className={`whot-chat-item ${isReaction ? 'is-reaction' : ''} ${isTurnHeader ? 'is-turn-header' : ''} ${isWarning ? 'is-warning' : ''}`}
                  >
                    <span className="whot-chat-item-idx">#{String(index + 1).padStart(2, '0')}</span>
                    <span className="whot-chat-item-text">{msg}</span>
                  </li>
                )
              })}
              <div ref={listEndRef} />
            </ul>
          )}
        </div>
      </aside>
    </>
  )
}

export default ChatDrawer

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, Send } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { extractApiError } from '../../services/api'
import { matchService } from '../../services/matchService'
import { Button } from '../common/Button'
import { Card, SectionHeader } from '../common/Card'
import { AlertBanner, EmptyState, Loader } from '../common/Feedback'

export const FanChatPanel = ({ matchId = 'demo', incomingMessage = null }) => {
  const { isAuthenticated } = useAuth()

  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const seenIdsRef = useRef(new Set())
  const listRef = useRef(null)

  const appendUnique = useCallback((items) => {
    const fresh = []
    for (const msg of items) {
      if (!msg) continue
      const key = String(msg._id || `${msg.userId}-${msg.createdAt}-${msg.message}`)
      if (seenIdsRef.current.has(key)) continue
      seenIdsRef.current.add(key)
      fresh.push(msg)
    }
    if (!fresh.length) return
    setMessages((prev) => [...prev, ...fresh].slice(-100))
  }, [])

  useEffect(() => {
    let active = true
    seenIdsRef.current = new Set()
    setMessages([])
    setLoading(true)

    matchService
      .getChatMessages(matchId)
      .then((data) => {
        if (!active) return
        appendUnique(data.messages || [])
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(extractApiError(err, 'Unable to load fan chat.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [matchId, appendUnique])

  useEffect(() => {
    if (!incomingMessage) return
    appendUnique([incomingMessage])
  }, [incomingMessage, appendUnique])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return

    setSending(true)
    setError('')

    try {
      const data = await matchService.sendChatMessage(matchId, text)
      if (data.message) {
        appendUnique([data.message])
      }
      setDraft('')
    } catch (err) {
      setError(extractApiError(err, 'Could not send message.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Fan chat"
        subtitle="Real-time · AI moderated · Limit 5 msgs / 10s"
      />

      <AlertBanner variant="error" message={error} />

      <div
        ref={listRef}
        className="mt-2 max-h-64 min-h-32 space-y-2 overflow-y-auto rounded-lg border border-border bg-bg/60 p-2.5"
      >
        {loading ? (
          <Loader label="Loading chat..." />
        ) : !messages.length ? (
          <EmptyState
            icon={MessageSquare}
            title="Start the conversation"
            description="No messages yet for this match. Be the first fan to cheer!"
          />
        ) : (
          messages.map((msg) => (
            <div
              key={msg._id || `${msg.userId}-${msg.createdAt}-${msg.message}`}
              className="rounded-md bg-elevated px-2.5 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-accent">
                  {msg.userName}
                  {msg.userRole === 'admin' ? (
                    <span className="ml-1 rounded bg-warning-dim px-1 py-0.5 text-[9px] uppercase text-warning">
                      Admin
                    </span>
                  ) : null}
                </span>
                {msg.createdAt && (
                  <span className="text-[10px] text-muted">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
              <p className="mt-0.5 break-words text-text">{msg.message}</p>
            </div>
          ))
        )}
      </div>

      {!isAuthenticated ? (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
          <span>Sign in to join the live chat.</span>
          <Link to="/login">
            <Button variant="secondary" size="sm">
              Sign in
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={300}
            placeholder="Type a message..."
            className="min-w-0 flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-text placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          <Button type="submit" size="sm" disabled={sending || !draft.trim()}>
            <Send className="h-3.5 w-3.5" />
          </Button>
        </form>
      )}
    </Card>
  )
}

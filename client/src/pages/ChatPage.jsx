import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { FanChatPanel } from '../components/chat/FanChatPanel'
import { Button } from '../components/common/Button'
import { useMatchSocket } from '../hooks/useMatchSocket'

export const ChatPage = () => {
  const [incomingChat, setIncomingChat] = useState(null)

  const handleChat = useCallback((payload) => {
    if (payload?.message) {
      setIncomingChat(payload.message)
    }
  }, [])

  useMatchSocket({
    matchId: 'demo',
    enabled: true,
    onChat: handleChat,
  })

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Fan Chat</h1>
          <p className="mt-0.5 text-sm text-muted">
            Live match room · 5 messages per 10s · AI-moderated for safe banter.
          </p>
        </div>
        <Link to="/match/demo">
          <Button variant="secondary" size="sm">
            Match Centre
          </Button>
        </Link>
      </header>

      <FanChatPanel matchId="demo" incomingMessage={incomingChat} />
    </div>
  )
}

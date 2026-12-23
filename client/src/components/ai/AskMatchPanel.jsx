import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, Sparkles } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { extractApiError } from '../../services/api'
import { matchService } from '../../services/matchService'
import { Button } from '../common/Button'
import { Card, SectionHeader } from '../common/Card'
import { AlertBanner } from '../common/Feedback'

const QUICK_QUESTIONS = [
  'How many runs has the team scored?',
  'How many wickets have fallen?',
  'What is the current run rate?',
]

export const AskMatchPanel = ({ matchId = 'demo' }) => {
  const { isAuthenticated } = useAuth()

  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [source, setSource] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const ask = async (promptText) => {
    const q = String(promptText ?? question).trim()
    if (!q) return

    setLoading(true)
    setError('')
    setAnswer('')
    setSource('')

    try {
      const data = await matchService.askMatch(matchId, q)
      setAnswer(data.answer || 'No answer returned.')
      setSource(data.source || '')
    } catch (err) {
      setError(extractApiError(err, 'Unable to answer question right now.'))
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    ask(question)
  }

  return (
    <Card>
      <SectionHeader
        title="Ask Match AI"
        subtitle="Grounded strictly in stored match deliveries"
      />

      {!isAuthenticated ? (
        <div className="rounded-lg border border-border bg-elevated px-3.5 py-3 text-xs text-muted">
          <p className="mb-2.5">Sign in to ask grounded questions about this match.</p>
          <Link to="/login">
            <Button variant="secondary" size="sm">
              Sign in to ask AI
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQuestion(q)
                  ask(q)
                }}
                disabled={loading}
                className="rounded-full border border-border bg-elevated px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-accent/40 hover:text-text disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about runs, wickets, overs, top scorer..."
              className="min-w-0 flex-1 rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-text placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
            <Button type="submit" size="sm" disabled={loading || !question.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>

          <AlertBanner variant="error" message={error} />

          {loading && (
            <div className="flex items-center gap-2 rounded-lg bg-elevated px-3 py-2.5 text-xs text-muted">
              <Sparkles className="h-3.5 w-3.5 animate-pulse text-accent" />
              Checking stored match data...
            </div>
          )}

          {answer && !loading && (
            <div className="rounded-lg border border-accent/25 bg-accent-dim/40 px-3 py-2.5 text-xs text-text">
              <p className="leading-relaxed">{answer}</p>
              {source && (
                <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">
                  Source: {source}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

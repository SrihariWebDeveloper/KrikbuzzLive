import { useCallback, useEffect, useState } from 'react'
import { Pause, Play, Shield, StepForward } from 'lucide-react'
import { Button } from '../components/common/Button'
import { Card, SectionHeader } from '../components/common/Card'
import { AlertBanner, Loader } from '../components/common/Feedback'
import { StatusBadge } from '../components/common/StatusBadge'
import { extractApiError } from '../services/api'
import { matchService } from '../services/matchService'

const OUTCOMES = [
  'dot',
  'single',
  'two',
  'three',
  'four',
  'six',
  'wicket',
  'wide',
  'noball',
  'bye',
  'legbye',
]

export const AdminSimulatorPage = () => {
  const [matchId, setMatchId] = useState('demo')
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadStatus = useCallback(async () => {
    try {
      const data = await matchService.simulateMatch(matchId, { action: 'status' })
      setStatus(data)
      setError('')
    } catch (err) {
      setError(extractApiError(err, 'Failed to fetch simulator status.'))
    } finally {
      setLoading(false)
    }
  }, [matchId])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  const runAction = async (payload, successMsg) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await matchService.simulateMatch(matchId, payload)
      setNotice(
        result.ball
          ? `Ball #${result.ball.seq} recorded: ${result.ball.overLabel} — ${result.ball.outcomeType.toUpperCase()} (${result.ball.totalRuns} run(s))`
          : successMsg || result.message || 'Simulator updated.'
      )
      await loadStatus()
    } catch (err) {
      setError(extractApiError(err, 'Simulator command failed.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-text">
            <Shield className="h-6 w-6 text-accent" />
            Admin Simulator
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Server-authorized controls for <code className="rounded bg-elevated px-1.5 py-0.5 text-text">{matchId}</code>.
          </p>
        </div>

        <StatusBadge status={status?.running ? 'LIVE' : status?.status || 'UPCOMING'} />
      </header>

      <AlertBanner variant="error" message={error} />
      <AlertBanner variant="success" message={notice} />

      {loading ? (
        <Loader label="Checking simulator status..." />
      ) : (
        <>
          <Card>
            <SectionHeader
              title="Simulator status"
              subtitle="Continuous generator persists every delivery in MongoDB."
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              <div className="rounded-lg bg-elevated px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-muted">Match</p>
                <p className="mt-0.5 text-sm font-semibold text-text">{status?.matchId}</p>
              </div>
              <div className="rounded-lg bg-elevated px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-muted">Running</p>
                <p className="mt-0.5 text-sm font-semibold text-accent">
                  {status?.running ? 'Yes' : 'Paused'}
                </p>
              </div>
              <div className="rounded-lg bg-elevated px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-muted">Interval</p>
                <p className="mt-0.5 text-sm font-semibold text-text">
                  {status?.intervalMs || 3000}ms
                </p>
              </div>
              <div className="rounded-lg bg-elevated px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-muted">Latest Seq</p>
                <p className="mt-0.5 text-sm font-semibold text-text">
                  #{status?.lastSeq ?? 0}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="primary"
                disabled={busy || status?.running}
                onClick={() => runAction({ action: 'start' }, 'Simulator started.')}
              >
                <Play className="h-4 w-4" />
                Start auto-sim
              </Button>
              <Button
                variant="danger"
                disabled={busy || !status?.running}
                onClick={() => runAction({ action: 'stop' }, 'Simulator stopped.')}
              >
                <Pause className="h-4 w-4" />
                Stop auto-sim
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => runAction({ action: 'step' })}
              >
                <StepForward className="h-4 w-4" />
                Step next ball
              </Button>
            </div>
          </Card>

          <Card>
            <SectionHeader
              title="Trigger specific delivery outcome"
              subtitle="Useful for verifying legal balls, extras, wickets, and over transitions."
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {OUTCOMES.map((outcome) => (
                <Button
                  key={outcome}
                  variant={outcome === 'wicket' ? 'danger' : 'secondary'}
                  size="sm"
                  disabled={busy}
                  onClick={() => runAction({ action: 'step', outcome })}
                  className="capitalize"
                >
                  {outcome}
                </Button>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

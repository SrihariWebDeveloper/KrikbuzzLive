import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Lock, Target } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { extractApiError } from '../../services/api'
import { matchService } from '../../services/matchService'
import { Button } from '../common/Button'
import { Card, SectionHeader } from '../common/Card'
import { AlertBanner, EmptyState, Loader } from '../common/Feedback'

const BUCKETS = [
  { value: '0-5', label: '0–5', hint: 'Tight over' },
  { value: '6-10', label: '6–10', hint: 'Balanced' },
  { value: '11+', label: '11+', hint: 'Big over' },
]

export const PredictionPanel = ({ matchId = 'demo', refreshKey = 0, onSubmitted }) => {
  const { isAuthenticated } = useAuth()

  const [windowInfo, setWindowInfo] = useState(null)
  const [predictions, setPredictions] = useState([])
  const [selectedBucket, setSelectedBucket] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadPredictions = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }
    try {
      const data = await matchService.getPredictions(matchId)
      setWindowInfo(data.window || null)
      setPredictions(data.predictions || [])
      setError('')
    } catch (err) {
      setError(extractApiError(err, 'Unable to load predictions.'))
    } finally {
      setLoading(false)
    }
  }, [matchId, isAuthenticated])

  useEffect(() => {
    loadPredictions()
  }, [loadPredictions, refreshKey])

  const existingForUpcoming =
    windowInfo &&
    predictions.find(
      (p) =>
        p.innings === windowInfo.currentInnings &&
        p.targetOver === windowInfo.upcomingOver
    )

  const handleSubmit = async () => {
    if (!selectedBucket || !windowInfo) return
    setSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const result = await matchService.submitPrediction(matchId, {
        bucket: selectedBucket,
        innings: windowInfo.currentInnings,
        targetOver: windowInfo.upcomingOver,
      })
      setSuccess(
        `Locked in "${selectedBucket}" for Innings ${result.prediction.innings}, Over ${
          result.prediction.targetOver + 1
        }.`
      )
      setSelectedBucket('')
      await loadPredictions()
      onSubmitted?.(result.prediction)
    } catch (err) {
      setError(extractApiError(err, 'Failed to submit prediction.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Over prediction"
        subtitle={
          windowInfo?.isOpen
            ? `Innings ${windowInfo.currentInnings} · Predict ${windowInfo.upcomingOverLabel} runs (10 exact / 3 adjacent)`
            : 'Pick runs for the upcoming over (0–5, 6–10, 11+)'
        }
      />

      {!isAuthenticated ? (
        <div className="rounded-lg border border-border bg-elevated px-3.5 py-3 text-xs text-muted">
          <p className="mb-2.5">Sign in to submit predictions and climb the leaderboard.</p>
          <Link to="/login">
            <Button variant="secondary" size="sm">
              Sign in to predict
            </Button>
          </Link>
        </div>
      ) : loading ? (
        <Loader label="Loading prediction window..." />
      ) : (
        <div className="space-y-3">
          <AlertBanner variant="error" message={error} />
          <AlertBanner variant="success" message={success} />

          {!windowInfo?.isOpen ? (
            <EmptyState
              icon={Lock}
              title="Predictions closed"
              description="This match has completed or reached its overs limit."
            />
          ) : existingForUpcoming ? (
            <div className="rounded-lg border border-accent/25 bg-accent-dim/50 px-3.5 py-3 text-xs text-accent">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Submitted for Innings {existingForUpcoming.innings}, Over{' '}
                {existingForUpcoming.targetOver + 1}: {existingForUpcoming.bucket}
              </p>
              <p className="mt-1 text-muted">
                Waiting for the over to finish before points are awarded.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {BUCKETS.map((item) => {
                  const active = selectedBucket === item.value
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setSelectedBucket(item.value)}
                      className={`rounded-lg border px-2 py-2.5 text-center transition-colors ${
                        active
                          ? 'border-accent bg-accent-dim text-accent'
                          : 'border-border bg-elevated text-text hover:border-accent/50'
                      }`}
                    >
                      <div className="text-sm font-bold tabular-nums">{item.label}</div>
                      <div className="text-[10px] text-muted">{item.hint}</div>
                    </button>
                  )
                })}
              </div>

              <Button
                className="w-full"
                size="sm"
                onClick={handleSubmit}
                disabled={!selectedBucket || submitting}
              >
                <Target className="h-3.5 w-3.5" />
                {submitting
                  ? 'Submitting...'
                  : `Lock prediction for ${windowInfo.upcomingOverLabel}`}
              </Button>
            </>
          )}

          {predictions.length > 0 && (
            <div className="border-t border-border pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Your predictions ({predictions.length})
              </p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {predictions.map((pred) => (
                  <div
                    key={pred._id || `${pred.innings}-${pred.targetOver}`}
                    className="flex items-center justify-between rounded-md bg-elevated px-2.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-text">
                        Inn {pred.innings} · Over {pred.targetOver + 1}
                      </span>
                      <span className="ml-2 rounded bg-bg px-1.5 py-0.5 text-[11px] text-muted tabular-nums">
                        {pred.bucket}
                      </span>
                    </div>
                    <div className="text-right tabular-nums">
                      {pred.status === 'scored' ? (
                        <span className={pred.points > 0 ? 'font-semibold text-accent' : 'text-muted'}>
                          +{pred.points} pts ({pred.actualRuns}r)
                        </span>
                      ) : (
                        <span className="text-warning">Pending</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

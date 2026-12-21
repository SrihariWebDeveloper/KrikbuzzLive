import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/common/Button'
import { Card } from '../components/common/Card'
import { AlertBanner } from '../components/common/Feedback'
import { Input } from '../components/common/Input'
import { useAuth } from '../hooks/useAuth'
import { extractApiError } from '../services/api'

export const SignupPage = () => {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { signup } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters long.')
      return
    }
    if (!email.trim()) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }

    setSubmitting(true)
    try {
      await signup({ name: name.trim(), email: email.trim(), password })
      navigate('/matches', { replace: true })
    } catch (err) {
      setError(extractApiError(err, 'Could not create account. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md flex-col justify-center">
      <div className="mb-6 text-center">
        <div className="inline-flex items-center gap-2 mb-3">
          <span className="text-2xl font-bold tracking-tight text-text">Krikbuzz</span>
          <span className="rounded bg-accent-dim px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-accent uppercase border border-accent/25">
            LIVE
          </span>
        </div>
        <h1 className="text-2xl font-bold text-text">Create your account</h1>
        <p className="mt-1 text-sm text-muted">
          Join as a fan to predict overs, climb the leaderboard, and chat live.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <AlertBanner variant="error" message={error} />

          <Input
            id="signup-name"
            label="Full name"
            type="text"
            placeholder="Virat Fan"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <Input
            id="signup-email"
            label="Email address"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            id="signup-password"
            label="Password"
            type="password"
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button type="submit" fullWidth disabled={submitting} className="mt-1">
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  )
}

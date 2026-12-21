import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MessageSquare, Shield, Sparkles, Target, Trophy } from 'lucide-react'
import { ProtectedRoute } from './components/common/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { AppLayout } from './layouts/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { MatchCentrePage } from './pages/MatchCentrePage'
import { MatchesPage } from './pages/MatchesPage'
import { SignupPage } from './pages/SignupPage'
import { StagePlaceholderPage } from './pages/StagePlaceholderPage'

export const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/matches" replace />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/match/:id" element={<MatchCentrePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />

            {/* Protected Fan Routes */}
            <Route
              path="/predictions"
              element={
                <ProtectedRoute>
                  <StagePlaceholderPage
                    icon={Target}
                    title="Over Predictions"
                    stage="Day 4"
                    description="Submit one prediction per over (0–5, 6–10, 11+) before the over begins and earn 10 points for exact or 3 for adjacent."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/leaderboard"
              element={
                <ProtectedRoute>
                  <StagePlaceholderPage
                    icon={Trophy}
                    title="Leaderboard"
                    stage="Day 4"
                    description="Live prediction rankings computed from scored over predictions will appear here."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat"
              element={
                <ProtectedRoute>
                  <StagePlaceholderPage
                    icon={MessageSquare}
                    title="Fan Chat"
                    stage="Day 4"
                    description="Real-time fan chat with rate limiting (5 messages / 10s) and AI moderation (HTTP 422 on abusive messages)."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ask-ai"
              element={
                <ProtectedRoute>
                  <StagePlaceholderPage
                    icon={Sparkles}
                    title="Ask Match AI"
                    stage="Day 4"
                    description="Ask questions answered strictly from stored match deliveries, with safe fallback responses when AI is unavailable."
                  />
                </ProtectedRoute>
              }
            />

            {/* Protected Admin Route */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <StagePlaceholderPage
                    icon={Shield}
                    title="Admin Simulator"
                    stage="Day 2"
                    description="Server-authorized admin controls for starting, pausing, and triggering deliveries in the match simulator."
                  />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/matches" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App

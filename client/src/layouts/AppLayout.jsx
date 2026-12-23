import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  LogOut,
  MessageSquare,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Tv,
} from 'lucide-react'
import { Button } from '../components/common/Button'
import { useAuth } from '../hooks/useAuth'

const NAV_ITEMS = [
  { to: '/matches', label: 'Matches', icon: LayoutGrid },
  { to: '/match/demo', label: 'Match Centre', icon: Tv },
  { to: '/predictions', label: 'Predictions', icon: Target },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/chat', label: 'Fan Chat', icon: MessageSquare },
  { to: '/ask-ai', label: 'Ask AI', icon: Sparkles },
]

export const AppLayout = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-bg/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link to="/matches" className="flex items-center gap-2 shrink-0">
            <span className="text-lg font-bold tracking-tight text-text">
              Krikbuzz
            </span>
            <span className="rounded bg-accent-dim px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-accent uppercase border border-accent/25">
              LIVE
            </span>
          </Link>

          {/* Desktop & Laptop Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {NAV_ITEMS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-elevated text-accent'
                      : 'text-muted hover:text-text hover:bg-elevated/60'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-danger-dim text-danger'
                      : 'text-muted hover:text-text hover:bg-elevated/60'
                  }`
                }
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </NavLink>
            )}
          </nav>

          {/* Right Auth Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <>
                <div className="hidden sm:flex flex-col items-end leading-tight">
                  <span className="text-xs font-semibold text-text">{user.name}</span>
                  <span className="text-[10px] uppercase tracking-wider text-accent">
                    {user.role}
                  </span>
                </div>
                <div
                  title={`${user.name} (${user.role})`}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-elevated text-sm font-bold text-accent"
                >
                  {user.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  aria-label="Log out"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="primary" size="sm">
                    Sign up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
        <Outlet />
      </main>

      {/* Tablet & Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-6 px-0.5 py-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition-colors min-w-0 ${
                  isActive ? 'text-accent' : 'text-muted hover:text-text'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full px-0.5">{label.split(' ')[0]}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  GitFork,
  LayoutDashboard,
  LogOut,
  Menu,
  Radar,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/useAuth.js'
import { getUserInitials } from '../../utils/formatters.js'

const getTopbarTitle = (pathname) => {
  if (pathname.startsWith('/dashboard')) return 'Dashboard'
  if (pathname.startsWith('/repos/')) return 'Repository Details'
  if (pathname.startsWith('/repos')) return 'Repositories'
  if (pathname.startsWith('/jobs/')) return 'Scan & Impact Analysis'
  return 'Blast Radius'
}

export function AppShell() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const closeSidebar = () => setSidebarOpen(false)
  const displayName = user?.name || user?.email || 'Authenticated User'
  const roleLabel = user?.role || 'member'

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop${sidebarOpen ? ' open' : ''}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <Link to="/dashboard" className="sidebar-brand" onClick={closeSidebar}>
          <span className="brand-mark" aria-hidden="true">
            <Radar size={18} />
          </span>
          <span>Blast Radius</span>
        </Link>

        <nav className="sidebar-nav" aria-label="Primary">
          <div className="sidebar-section-label">Workspace</div>
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            onClick={closeSidebar}
          >
            <LayoutDashboard size={17} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to="/repos"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            onClick={closeSidebar}
          >
            <GitFork size={17} />
            <span>Repositories</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="user-avatar" aria-hidden="true">
              {getUserInitials(displayName)}
            </span>
            <div className="user-meta">
              <span className="user-name" title={displayName}>
                {displayName}
              </span>
              <span className="user-role">{roleLabel}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-block"
            onClick={logout}
          >
            <LogOut size={14} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <span className="topbar-title">
              {getTopbarTitle(location.pathname)}
            </span>
          </div>
          <span className="badge badge-info">API v1</span>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

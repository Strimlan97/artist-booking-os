import { NavLink, Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import type { ReactNode } from 'react'

type ShellProps = {
  title: string
  subtitle?: string
  children: ReactNode
  links?: Array<{ to: string; label: string }>
}

export function Shell({ title, subtitle, children, links = [] }: ShellProps) {
  const { user, signOut } = useAuth()

  return (
    <div className="app-shell">
      <header className="aurora-header">
        <div className="header-row">
          <div>
            <p className="brand">Artist Booking OS</p>
            <h1 className="brand-sub" style={{ color: 'var(--text-primary)', fontSize: '1.05rem' }}>
              {title}
            </h1>
            {subtitle ? <p className="brand-sub">{subtitle}</p> : null}
            <span className="badge badge-demo">Syntetisk demo</span>
          </div>
          <div className="stack" style={{ justifyItems: 'end' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              {user?.email}
            </span>
            <div className="row">
              <Link className="btn btn-ghost" to="/">
                Arbetsytor
              </Link>
              <button type="button" className="btn btn-ghost" onClick={() => void signOut()}>
                Logga ut
              </button>
            </div>
          </div>
        </div>
        {links.length > 0 ? (
          <nav className="nav-links" aria-label="Sidinnehåll">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        ) : null}
      </header>
      <main className="main">{children}</main>
    </div>
  )
}

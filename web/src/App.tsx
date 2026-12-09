import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import { RequireAuth } from './components/RequireAuth'
import { LoginPage } from './pages/LoginPage'
import { HomePage } from './pages/HomePage'
import { AcceptInvitePage } from './pages/AcceptInvitePage'
import { AgencyTodayPage } from './pages/AgencyTodayPage'
import { AgencyArtistsPage } from './pages/AgencyArtistsPage'
import { AgencyGigsPage } from './pages/AgencyGigsPage'
import { AgencyOpportunitiesPage } from './pages/AgencyOpportunitiesPage'
import { AgencyCalendarPage } from './pages/AgencyCalendarPage'
import { PortalPage } from './pages/PortalPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <HomePage />
              </RequireAuth>
            }
          />
          <Route
            path="/invite/accept"
            element={
              <RequireAuth>
                <AcceptInvitePage />
              </RequireAuth>
            }
          />
          <Route
            path="/agency/:agencyId/today"
            element={
              <RequireAuth>
                <AgencyTodayPage />
              </RequireAuth>
            }
          />
          <Route
            path="/agency/:agencyId/artists"
            element={
              <RequireAuth>
                <AgencyArtistsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/agency/:agencyId/opportunities"
            element={
              <RequireAuth>
                <AgencyOpportunitiesPage />
              </RequireAuth>
            }
          />
          <Route
            path="/agency/:agencyId/calendar"
            element={
              <RequireAuth>
                <AgencyCalendarPage />
              </RequireAuth>
            }
          />
          <Route
            path="/agency/:agencyId/gigs"
            element={
              <RequireAuth>
                <AgencyGigsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/portal/:artistId/management"
            element={
              <RequireAuth>
                <PortalPage kind="management" />
              </RequireAuth>
            }
          />
          <Route
            path="/portal/:artistId/member"
            element={
              <RequireAuth>
                <PortalPage kind="member" />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

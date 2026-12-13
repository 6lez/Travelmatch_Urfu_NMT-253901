import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import {
  canViewAnalytics,
  canViewDirectory,
  canViewEmployees,
  canViewFilters,
} from '../utils/roles.js'
import Layout from '../components/layout/Layout/Layout.jsx'
import LoginPage from '../pages/LoginPage/LoginPage.jsx'
import RegisterPage from '../pages/RegisterPage/RegisterPage.jsx'
import ConfirmEmailPage from '../pages/ConfirmEmailPage/ConfirmEmailPage.jsx'
import VerifyEmailPage from '../pages/VerifyEmailPage/VerifyEmailPage.jsx'
import ResetPasswordPage from '../pages/ResetPasswordPage/ResetPasswordPage.jsx'
import ForgotPasswordPage from '../pages/ForgotPasswordPage/ForgotPasswordPage.jsx'
import InvitePage from '../pages/InvitePage/InvitePage.jsx'
import PageLoading from '../components/common/PageLoading/PageLoading.jsx'
import RequestsPage from '../pages/RequestsPage/RequestsPage.jsx'
import RequestNewPage from '../pages/RequestNewPage/RequestNewPage.jsx'
import RequestPage from '../pages/RequestPage/RequestPage.jsx'
import VariantsPage from '../pages/VariantsPage/VariantsPage.jsx'
import VariantPage from '../pages/VariantPage/VariantPage.jsx'
import ComparePage from '../pages/ComparePage/ComparePage.jsx'
import ProgramPage from '../pages/ProgramPage/ProgramPage.jsx'
import ProgramSuccessPage from '../pages/ProgramSuccessPage/ProgramSuccessPage.jsx'
import HistoryPage from '../pages/HistoryPage/HistoryPage.jsx'
import HistoryIndexPage from '../pages/HistoryIndexPage/HistoryIndexPage.jsx'
import EventPage from '../pages/EventPage/EventPage.jsx'
import CollectionsPage from '../pages/CollectionsPage/CollectionsPage.jsx'
import CollectionPage from '../pages/CollectionPage/CollectionPage.jsx'
import DirectoryPage from '../pages/DirectoryPage/DirectoryPage.jsx'
import EmployeesPage from '../pages/EmployeesPage/EmployeesPage.jsx'
import AnalyticsPage from '../pages/AnalyticsPage/AnalyticsPage.jsx'
import FiltersPage from '../pages/FiltersPage/FiltersPage.jsx'
import SettingsPage from '../pages/SettingsPage/SettingsPage.jsx'
import HelpPage from '../pages/HelpPage/HelpPage.jsx'

function RequireAuth({ children }) {
  const { isAuthenticated, status } = useAuth()
  const location = useLocation()

  // Пока refresh-кука не проверена, не отправляем пользователя на /login
  if (status === 'loading') {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <PageLoading title="Проверяем сессию" description="Один мгновенный запрос к API." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}

// Закрывает раздел для ролей без доступа, даже если адрес введён вручную.
function RequireRole({ allow, children }) {
  const { user } = useAuth()
  if (!allow(user)) return <Navigate to="/requests" replace />
  return children
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/confirm" element={<ConfirmEmailPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/invite" element={<InvitePage />} />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/requests" replace />} />
        <Route path="/requests" element={<RequestsPage />} />
        <Route path="/requests/new" element={<RequestNewPage />} />
        <Route path="/requests/:id" element={<RequestPage />} />
        <Route path="/requests/:id/variants" element={<VariantsPage />} />
        <Route path="/requests/:id/variants/:variantId" element={<VariantPage />} />
        <Route path="/requests/:id/compare" element={<ComparePage />} />
        <Route path="/requests/:id/program" element={<ProgramPage />} />
        <Route path="/requests/:id/program/success" element={<ProgramSuccessPage />} />
        <Route path="/requests/:id/history" element={<HistoryPage />} />
        <Route path="/requests/:id/history/:eventId" element={<EventPage />} />

        <Route path="/collections" element={<CollectionsPage />} />
        <Route path="/collections/:id" element={<CollectionPage />} />
        <Route
          path="/directory"
          element={
            <RequireRole allow={canViewDirectory}>
              <DirectoryPage />
            </RequireRole>
          }
        />
        <Route
          path="/employees"
          element={
            <RequireRole allow={canViewEmployees}>
              <EmployeesPage />
            </RequireRole>
          }
        />
        <Route
          path="/analytics"
          element={
            <RequireRole allow={canViewAnalytics}>
              <AnalyticsPage />
            </RequireRole>
          }
        />
        <Route
          path="/filters"
          element={
            <RequireRole allow={canViewFilters}>
              <FiltersPage />
            </RequireRole>
          }
        />
        <Route path="/history" element={<HistoryIndexPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/help" element={<HelpPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default AppRoutes

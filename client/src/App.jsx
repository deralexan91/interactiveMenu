import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth.jsx';
import ErrorBoundary from './components/shared/ErrorBoundary.jsx';
import LoadingSpinner from './components/shared/LoadingSpinner.jsx';
import ProtectedRoute from './components/shared/ProtectedRoute.jsx';

// Route-level code splitting: customers only download the menu bundle.
const MenuPage = lazy(() => import('./pages/MenuPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));
const PlatformLoginPage = lazy(() => import('./pages/PlatformLoginPage.jsx'));
const PlatformPage = lazy(() => import('./pages/PlatformPage.jsx'));

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        <Routes>
          <Route path="/" element={<Navigate to="/admin/login" replace />} />
          <Route
            path="/admin"
            element={
              <AuthProvider>
                <Outlet />
              </AuthProvider>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="registro" element={<RegisterPage />} />
            <Route path="dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="menu" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
            <Route path="ajustes" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path="/plataforma" element={<PlatformPage />} />
          <Route path="/plataforma/login" element={<PlatformLoginPage />} />
          <Route path="/:slug" element={<MenuPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

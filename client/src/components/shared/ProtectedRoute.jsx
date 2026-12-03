import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import LoadingSpinner from './LoadingSpinner.jsx';

export default function ProtectedRoute({ children, ownerOnly = false }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingSpinner fullScreen />;
  if (status !== 'authenticated') return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (ownerOnly && user?.role !== 'owner') return <Navigate to="/admin/dashboard" replace />;
  return children;
}

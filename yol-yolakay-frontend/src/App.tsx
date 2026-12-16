import React, { Suspense } from 'react';
import { reportError } from './monitoring';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Loader from './components/common/Loader';
import ErrorBoundary from './components/common/ErrorBoundary';

// Lazy loading pages & layouts
const UserLayout = React.lazy(() => import('./layouts/UserLayout'));
const DriverLayout = React.lazy(() => import('./layouts/DriverLayout'));
const AdminLayout = React.lazy(() => import('./layouts/AdminLayout'));

// Auth Pages
const LoginPage = React.lazy(() => import('./pages/auth/LoginPage'));
const OtpVerifyPage = React.lazy(() => import('./pages/auth/OtpVerifyPage'));
const CompleteProfilePage = React.lazy(() => import('./pages/auth/CompleteProfilePage'));

// User Pages
const UserHomePage = React.lazy(() => import('./pages/user/UserHomePage'));
const OffersListPage = React.lazy(() => import('./pages/user/OffersListPage'));
const RideHistoryPage = React.lazy(() => import('./pages/user/RideHistoryPage'));
const SearchPage = React.lazy(() => import('./pages/user/SearchPage'));

// Driver Pages
const DriverHomePage = React.lazy(() => import('./pages/driver/DriverHomePage'));
const SendOfferPage = React.lazy(() => import('./pages/driver/SendOfferPage'));
const DriverHistoryPage = React.lazy(() => import('./pages/driver/DriverHistoryPage'));
const DriverTripsPage = React.lazy(() => import('./pages/driver/DriverTripsPage'));

// Admin Pages
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers = React.lazy(() => import('./pages/admin/AdminUsers'));
const AdminDrivers = React.lazy(() => import('./pages/admin/AdminDrivers'));
const AdminRides = React.lazy(() => import('./pages/admin/AdminRides'));
const AdminRoles = React.lazy(() => import('./pages/admin/AdminRoles'));
const AdminAuditLogs = React.lazy(() => import('./pages/admin/AdminAuditLogs'));

// Shared Pages
const ProfilePage = React.lazy(() => import('./pages/shared/ProfilePage'));
const SettingsPage = React.lazy(() => import('./pages/shared/SettingsPage'));
const NotificationsPage = React.lazy(() => import('./pages/shared/NotificationsPage'));
const PublicTrackPage = React.lazy(() => import('./pages/shared/PublicTrackPage'));

// Protected route wrapper
interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { isAuthenticated, isProfileComplete, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isProfileComplete && window.location.pathname !== '/complete-profile') {
    return <Navigate to="/complete-profile" replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

function App() {
  const { user } = useAuthStore();

  return (
    <ErrorBoundary onError={(error) => reportError(error)}>
    <Suspense fallback={<Loader />}>
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-otp" element={<OtpVerifyPage />} />
        <Route path="/track/:token" element={<PublicTrackPage />} />

        {/* Complete Profile (must be authenticated) */}
        <Route 
          path="/complete-profile" 
          element={
            <ProtectedRoute>
              <CompleteProfilePage />
            </ProtectedRoute>
          } 
        />

        {/* Passenger (User) Routes */}
        <Route 
          path="/" 
          element={
            <ProtectedRoute allowedRoles={['user', 'driver', 'admin', 'moderator']}>
              {/* Root redirect depending on role */}
              {user?.role === 'admin' || user?.role === 'moderator' ? (
                <Navigate to="/admin/dashboard" replace />
              ) : user?.role === 'driver' ? (
                <Navigate to="/driver" replace />
              ) : (
                <Navigate to="/home" replace />
              )}
            </ProtectedRoute>
          } 
        />

        <Route 
          element={
            <ProtectedRoute allowedRoles={['user']}>
              <UserLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/home" element={<UserHomePage />} />
          <Route path="/offers/:rideId" element={<OffersListPage />} />
          <Route path="/history" element={<RideHistoryPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>

        {/* Driver Routes */}
        <Route 
          element={
            <ProtectedRoute allowedRoles={['driver']}>
              <DriverLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/driver" element={<DriverHomePage />} />
          <Route path="/driver/offer/:rideId" element={<SendOfferPage />} />
          <Route path="/driver/history" element={<DriverHistoryPage />} />
          <Route path="/driver/trips" element={<DriverTripsPage />} />
          <Route path="/driver/profile" element={<ProfilePage />} />
          <Route path="/driver/settings" element={<SettingsPage />} />
          <Route path="/driver/notifications" element={<NotificationsPage />} />
        </Route>

        {/* Admin Routes */}
        <Route 
          element={
            <ProtectedRoute allowedRoles={['admin', 'moderator']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/drivers" element={<AdminDrivers />} />
          <Route path="/admin/rides" element={<AdminRides />} />
          <Route path="/admin/roles" element={<AdminRoles />} />
          <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
        </Route>

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </ErrorBoundary>
  );
}

export default App;

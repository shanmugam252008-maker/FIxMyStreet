import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/common/ProtectedRoute';
import ErrorBoundary from './components/common/ErrorBoundary';
import { useAuth } from './context/AuthContext';

const LandingPage = lazy(() => import('./pages/citizen/LandingPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const CitizenDashboard = lazy(() => import('./pages/citizen/CitizenDashboard'));
const ReportIssuePage = lazy(() => import('./pages/citizen/ReportIssuePage'));
const ExplorePage = lazy(() => import('./pages/citizen/ExplorePage'));
const ComplaintDetailsPage = lazy(() => import('./pages/citizen/ComplaintDetailsPage'));
const MyComplaintsPage = lazy(() => import('./pages/citizen/MyComplaintsPage'));
const PublicDashboardPage = lazy(() => import('./pages/citizen/PublicDashboardPage'));
const ProfilePage = lazy(() => import('./pages/citizen/ProfilePage'));
const NotificationsPage = lazy(() => import('./pages/citizen/NotificationsPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AuthorityDashboardPage = lazy(() => import('./pages/authority/AuthorityDashboardPage'));

function RoleRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-slate-50">
        <div className="text-slate-600 text-sm font-medium">Loading...</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'authority') return <Navigate to="/authority" replace />;
  return <Navigate to="/dashboard" replace />;
}

function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1">
        <ErrorBoundary>
          <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500">Loading...</div>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/public-dashboard" element={<PublicDashboardPage />} />
        <Route path="/complaints/:id" element={<ComplaintDetailsPage />} />

        <Route path="/dashboard" element={<ProtectedRoute roles={['citizen']}><CitizenDashboard /></ProtectedRoute>} />
        <Route path="/report" element={<ProtectedRoute roles={['citizen', 'admin']}><ReportIssuePage /></ProtectedRoute>} />
        <Route path="/my-complaints" element={<ProtectedRoute roles={['citizen']}><MyComplaintsPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute roles={['citizen', 'admin', 'authority']}><ProfilePage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute roles={['citizen', 'admin', 'authority']}><NotificationsPage /></ProtectedRoute>} />

        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboardPage /></ProtectedRoute>} />
        <Route path="/authority" element={<ProtectedRoute roles={['authority', 'admin']}><AuthorityDashboardPage /></ProtectedRoute>} />

        <Route path="/home" element={<RoleRedirect />} />
        <Route path="*" element={<div className="max-w-3xl mx-auto px-4 py-20 text-center"><h1 className="text-3xl font-bold text-slate-900">Page not found</h1><p className="mt-3 text-slate-600">The page you’re looking for doesn’t exist.</p></div>} />
      </Route>
    </Routes>
  );
}

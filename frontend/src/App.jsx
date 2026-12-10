import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

// Layout & Protected Route Components
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import SettingsRegister from './pages/SettingsRegister';
import ChangeRequests from './pages/ChangeRequests';
import ApprovalPanel from './pages/ApprovalPanel';
import AuditHistory from './pages/AuditHistory';
import NotFound from './pages/NotFound';

import './App.css';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public Authentication Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Protected App Routes Wrapped in SaaS Layout Shell */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              {/* Default redirect to Dashboard */}
              <Route index element={<Navigate to="/dashboard" replace />} />

              {/* Module 2: Dashboard */}
              <Route path="dashboard" element={<Dashboard />} />

              {/* Module 3: Settings Register */}
              <Route path="settings" element={<SettingsRegister />} />

              {/* Module 4: Change Requests (Admin and Editor only) */}
              <Route
                path="changes"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'editor']}>
                    <ChangeRequests />
                  </ProtectedRoute>
                }
              />

              {/* Module 5: Approval & Triage Panel (Admin only) */}
              <Route
                path="approvals"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <ApprovalPanel />
                  </ProtectedRoute>
                }
              />

              {/* Module 6: Audit History */}
              <Route path="history" element={<AuditHistory />} />
            </Route>

            {/* 404 Catch-All */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';
import { ShieldAlert } from 'lucide-react';

export const ProtectedRoute = ({ children, requiredRole = null, allowedRoles = null }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner text="Authenticating session..." fullHeight />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check specific required role
  if (requiredRole && user?.role !== requiredRole) {
    return (
      <div className="forbidden-box">
        <div className="forbidden-icon">
          <ShieldAlert size={48} />
        </div>
        <h2>Access Restricted</h2>
        <p>
          Your current account role (<strong>{user?.role}</strong>) does not have permission to access this administrative module.
        </p>
        <p className="forbidden-sub">
          Required access level: <strong>{requiredRole}</strong>.
        </p>
      </div>
    );
  }

  // Check allowed roles array
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="forbidden-box">
        <div className="forbidden-icon">
          <ShieldAlert size={48} />
        </div>
        <h2>Access Restricted</h2>
        <p>
          Your current account role (<strong>{user?.role}</strong>) is not authorized for this section.
        </p>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;


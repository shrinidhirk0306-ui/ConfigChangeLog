import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, LayoutDashboard } from 'lucide-react';

export const NotFound = () => {
  return (
    <div className="not-found-container">
      <div className="not-found-card">
        <div className="not-found-icon">
          <AlertCircle size={48} />
        </div>
        <h2>404 - Page Not Found</h2>
        <p>The module or URL you requested does not exist in this register.</p>
        <Link to="/dashboard" className="btn btn-primary">
          <LayoutDashboard size={16} />
          <span>Return to Dashboard</span>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;


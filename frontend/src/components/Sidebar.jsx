import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Sliders, 
  GitPullRequest, 
  CheckSquare, 
  History, 
  LogOut, 
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from './StatusBadge';

export const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout, isAdmin } = useAuth();

  return (
    <>
      {/* Mobile overlay backdrop */}
      {isOpen && <div className="sidebar-mobile-overlay" onClick={onClose} />}

      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-icon">
            <Sliders size={20} />
          </div>
          <div className="brand-text">
            <h1>ConfigChange</h1>
            <span>Audit & Control Register</span>
          </div>
          <button className="sidebar-close-mobile" onClick={onClose} aria-label="Close sidebar">
            <X size={20} />
          </button>
        </div>

        {/* User identification card */}
        {user && (
          <div className="sidebar-user-card">
            <div className="user-avatar-circle">
              {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="user-details">
              <span className="user-name" title={user.name}>{user.name}</span>
              <span className="user-email" title={user.email}>{user.email}</span>
            </div>
            <div className="user-role-wrap">
              <RoleBadge role={user.role} />
            </div>
          </div>
        )}

        <nav className="sidebar-nav">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            onClick={onClose}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            onClick={onClose}
          >
            <Sliders size={18} />
            <span>Settings Register</span>
          </NavLink>

          {/* Change Requests visible to Admin and Editor (or Viewer can view if permitted, prompt specifies: Admin full, Editor view requests, Viewer read-only settings & history) */}
          {!user || user.role !== 'viewer' ? (
            <NavLink
              to="/changes"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <GitPullRequest size={18} />
              <span>Change Requests</span>
            </NavLink>
          ) : null}

          {/* Approval Panel is strictly Admin Only */}
          {isAdmin && (
            <NavLink
              to="/approvals"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <CheckSquare size={18} />
              <span>Approval Panel</span>
              <span className="nav-admin-pill">Admin</span>
            </NavLink>
          )}

          <NavLink
            to="/history"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            onClick={onClose}
          >
            <History size={18} />
            <span>Audit History</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button className="sidebar-logout-btn" onClick={logout} title="Sign out of system">
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
          <div className="sidebar-version">v1.2.0 • Secured by JWT</div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;


import React, { useState, useEffect } from 'react';
import { Menu, Wifi, WifiOff, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RoleBadge } from './StatusBadge';
import api from '../services/api';

export const Navbar = ({ pageTitle = 'Dashboard', onToggleSidebar }) => {
  const { user, logout } = useAuth();
  const [serverOnline, setServerOnline] = useState(true);

  // Periodic health check ping
  useEffect(() => {
    let isMounted = true;
    const checkServerHealth = async () => {
      try {
        await api.get('/health');
        if (isMounted) setServerOnline(true);
      } catch {
        if (isMounted) setServerOnline(false);
      }
    };

    checkServerHealth();
    const interval = setInterval(checkServerHealth, 30000); // Check every 30s
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <header className="top-navbar">
      <div className="navbar-left">
        <button
          className="navbar-hamburger"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation drawer"
        >
          <Menu size={22} />
        </button>
        <div className="navbar-title-wrap">
          <h2>{pageTitle}</h2>
        </div>
      </div>

      <div className="navbar-right">
        {/* System API Health Status Indicator */}
        <div
          className={`server-status-pill ${serverOnline ? 'status-online' : 'status-offline'}`}
          title={serverOnline ? 'Backend API connection active' : 'Backend API connection unreachable'}
        >
          {serverOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
          <span>{serverOnline ? 'API Connected' : 'API Offline'}</span>
        </div>

        {/* User quick profile & logout */}
        {user && (
          <div className="navbar-user-section">
            <div className="navbar-user-info">
              <span className="navbar-user-name">{user.name}</span>
              <RoleBadge role={user.role} />
            </div>
            <button
              className="navbar-logout-icon"
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;


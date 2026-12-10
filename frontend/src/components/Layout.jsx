import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

export const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const [prevPath, setPrevPath] = useState(location.pathname);

  // Close mobile sidebar on route transition
  if (location.pathname !== prevPath) {
    setPrevPath(location.pathname);
    setSidebarOpen(false);
  }

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/settings')) return 'Settings Register';
    if (path.startsWith('/changes')) return 'Change Requests';
    if (path.startsWith('/approvals')) return 'Approval & Review Panel';
    if (path.startsWith('/history')) return 'Audit Change History';
    return 'Dashboard Overview';
  };

  return (
    <div className="app-container">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-wrapper">
        <Navbar
          pageTitle={getPageTitle()}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />
        <main className="content-area">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;


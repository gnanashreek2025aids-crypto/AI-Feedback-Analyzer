import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { MenuIcon } from './Icons';

const pageTitles = {
  '/dashboard': 'Analytics Dashboard',
  '/feedback': 'Feedback Management',
  '/feedback/new': 'Submit Customer Feedback',
  '/products': 'Product Management',
  '/insights': 'AI Insights & Summaries',
  '/profile': 'Account Profile',
};

const Layout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const title = pageTitles[location.pathname] || 'AI Feedback Analyzer';

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <MenuIcon size={20} />
          </button>
          <h1 className="topbar-title">{title}</h1>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;


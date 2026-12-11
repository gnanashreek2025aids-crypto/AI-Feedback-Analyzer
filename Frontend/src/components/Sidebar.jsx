import { NavLink } from 'react-router-dom';
import { useAuth } from './AuthContext';
import {
  DashboardIcon,
  FeedbackIcon,
  AddIcon,
  ProductIcon,
  SparklesIcon,
  UserIcon,
  LogoutIcon,
} from './Icons';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: DashboardIcon },
  { to: '/feedback', label: 'Feedback Management', icon: FeedbackIcon },
  { to: '/feedback/new', label: 'Add Feedback', icon: AddIcon },
  { to: '/products', label: 'Product Management', icon: ProductIcon },
  { to: '/insights', label: 'AI Insights', icon: SparklesIcon },
  { to: '/profile', label: 'Profile', icon: UserIcon },
];

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">
            <SparklesIcon size={20} />
          </div>
          <div>
            <div className="brand-title">AI Feedback</div>
            <div className="brand-subtitle">Sentiment Analyzer</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main Navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/feedback'}
              onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="user-avatar">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name || 'User'}</div>
              <div className="user-role">{user?.role === 'admin' ? 'Administrator' : 'Member'}</div>
            </div>
          </div>
          <button type="button" className="btn-logout" onClick={logout}>
            <LogoutIcon size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;


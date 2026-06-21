import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './css/navbar.css';
import LogoIcon from './assets/img/logo-icon.png';

const Navbar = () => {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = (e) => {
    e.preventDefault();
    logout();
  };

  return (
    <header className="navbar">
      <a className="cs-nav-brand" href="/#/clipboard" aria-label="ClipSync dashboard">
        <img src={LogoIcon} alt="" />
        <span>ClipSync</span>
      </a>

      <nav className="cs-nav-actions" aria-label="Account actions">
        <div className="cs-profile">
          <button
            className="cs-profile-trigger"
            type="button"
            aria-expanded={profileOpen}
            aria-controls="clipsync-profile-card"
            onClick={() => setProfileOpen((current) => !current)}
          >
            Profile
          </button>
          <div
            id="clipsync-profile-card"
            className={`cs-profile-card ${profileOpen ? 'is-open' : ''}`}
            hidden={!profileOpen}
          >
            <span className="cs-profile-label">Signed in as</span>
            <strong>{user?.name || 'ClipSync user'}</strong>
            <p>{user?.email || 'No email loaded'}</p>
            <div>
              <span>Device identity</span>
              <strong>Desktop</strong>
            </div>
          </div>
        </div>
        <a className="cs-logout-link" href="/#/" onClick={handleLogout}>
          Logout
        </a>
      </nav>
    </header>
  );
};

export default Navbar;

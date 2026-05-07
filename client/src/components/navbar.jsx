import React from 'react';
import { useAuth } from '../context/AuthContext';
import './css/navbar.css';
import Logo from './assets/img/new_logo.png';

const Navbar = () => {
  const { user, logout } = useAuth();

  const handleLogout = (e) => {
    e.preventDefault();
    logout();
  };

  return (
    <div className="navbar">
      <img src={Logo} alt="app logo" />
      <div className="list-items">
        <div className="list-choice">
          <div className="list-choice-title">Profile</div>
          <div className="list-choice-objects">
            <label>
              <input type="radio" name="month" readOnly />
              <span>
                Name: {user?.name || ''}
                <br />
                Email: {user?.email || ''}
              </span>
            </label>
          </div>
        </div>
        <a href="/#/" onClick={handleLogout}>
          logout
        </a>
      </div>
    </div>
  );
};

export default Navbar;

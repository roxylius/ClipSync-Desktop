import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import './css/signup.css';
import LogoIcon from './assets/img/logo-icon.png';
import LaptopIcon from './assets/img/laptop.png';
import MobileIcon from './assets/img/smartphone.png';

const Signup = ({ isLoginRoute = false }) => {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();

  const [isLogin, setIsLogin] = useState(isLoginRoute);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleForm = async (event) => {
    event.preventDefault();
    setError('');

    try {
      const apiFn = isLogin ? authApi.login : authApi.signup;
      const result = await apiFn(formData);

      if (result.status === 200) {
        // refreshSession re-fetches user data from server to populate AuthContext after login/signup
        await refreshSession();
        navigate('/clipboard');
      } else {
        setError(result.data?.message || 'Authentication failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    }
  };

  const title = isLogin ? 'Return to sync' : 'Create account';
  const intro = isLogin
    ? 'Use the same account on desktop and Android to keep your clipboard connected.'
    : 'Create the account that lets your clipboard move with you across devices.';

  return (
    <div className="cs-auth-page" data-testid="auth-shell">
      <div className="cs-auth-shell">
        <section className="cs-auth-story" aria-label="ClipSync account context">
          <a className="cs-auth-brand" href="/#/">
            <img src={LogoIcon} alt="" />
            <span>ClipSync</span>
          </a>

          <div className="cs-auth-artifact" aria-label="How ClipSync shares clipboard text">
            <div className="cs-clipboard-map" aria-hidden="true">
              <div className="cs-clipboard-node cs-clipboard-node--desktop">
                <img src={LaptopIcon} alt="" />
                <div>
                  <span>Desktop</span>
                  <strong>Copy text here</strong>
                </div>
              </div>
              <div className="cs-clipboard-core">
                <img src={LogoIcon} alt="" />
                <span>Shared clipboard</span>
              </div>
              <div className="cs-clipboard-node cs-clipboard-node--android">
                <img src={MobileIcon} alt="" />
                <div>
                  <span>Android</span>
                  <strong>Paste it there</strong>
                </div>
              </div>
            </div>
            <div className="cs-auth-copy">
              <p className="cs-label">{isLogin ? 'Welcome back' : 'Clipboard sync'}</p>
              <h1>{isLogin ? 'Keep your devices connected.' : 'Copy here. Paste there.'}</h1>
              <p>
                Sign in with the same account on your desktop and Android device.
                ClipSync keeps them paired so copied text is ready where you need it.
              </p>
            </div>
          </div>

          <ol className="cs-auth-flow" aria-label="ClipSync setup flow">
            <li>
              <span>01</span>
              <div>
                <strong>Use the same account</strong>
                <p>Sign in on your computer and phone.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Turn on clipboard sync</strong>
                <p>Switch it on once from the app.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Copy and paste anywhere</strong>
                <p>Copied text appears on your other device.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="cs-auth-panel" aria-label={title}>
          <div className="cs-auth-panel-head">
            <p className="cs-label">{isLogin ? 'Login' : 'Signup'}</p>
            <h2>{title}</h2>
            <p>{intro}</p>
          </div>

          <form className="cs-auth-form" onSubmit={handleForm}>
            {!isLogin ? (
              <label>
                <span>Name</span>
                <input
                  type="text"
                  name="name"
                  placeholder="Pocket Mac"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </label>
            ) : null}

            <label>
              <span>Email address</span>
              <input
                type="email"
                name="email"
                placeholder="you@clipsync.local"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </label>

            <label>
              <span>Password</span>
              <input
                type="password"
                name="password"
                placeholder="Minimum 8 characters"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </label>

            {error ? <p className="cs-form-error" role="alert">{error}</p> : null}

            <button className="btns cs-primary-action" type="submit">
              {isLogin ? 'Login' : 'Create account'}
            </button>
          </form>

          <div className="cs-auth-switch">
            <span>{isLogin ? "Don't have an account?" : 'Already have an account?'}</span>
            <button
              type="button"
              onClick={() => setIsLogin((current) => !current)}
            >
              {isLogin ? 'Signup' : 'Login'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Signup;

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import './css/signup.css';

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

  return (
    <div className="container">
      <div className="overlay">
        <div className="img"></div>
        <div className="form">
          <div className="form-top">
            <form onSubmit={handleForm}>
              <div className="nested-form">
                {isLogin ? (
                  <h2>Login into Account</h2>
                ) : (
                  <>
                    <h2>Create an Account</h2>
                    <input
                      type="text"
                      name="name"
                      placeholder="Name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                    />
                  </>
                )}

                <input
                  type="email"
                  name="email"
                  placeholder="Email Address"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
                <input
                  type="password"
                  name="password"
                  placeholder="Password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
                <button className="btns" type="submit">
                  {isLogin ? 'Login' : 'Sign Up'}
                </button>

                {isLogin ? (
                  <p className="login-text">
                    Don't have an account?{' '}
                    <a
                      href="/#/"
                      onClick={(e) => {
                        e.preventDefault();
                        setIsLogin(false);
                      }}
                    >
                      Signup
                    </a>
                  </p>
                ) : (
                  <p className="login-text">
                    Already have an account?{' '}
                    <a
                      href="/#/"
                      onClick={(e) => {
                        e.preventDefault();
                        setIsLogin(true);
                      }}
                    >
                      Login
                    </a>
                  </p>
                )}
                {error && <p className="error">{error}</p>}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;

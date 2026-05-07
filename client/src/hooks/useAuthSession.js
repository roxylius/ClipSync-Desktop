import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * validates server session on mount — redirects to login if session is expired or missing
 * @param {Object} opts
 * @param {string} opts.redirectTo - path to redirect to if unauthenticated (default: '/')
 */
const useAuthSession = ({ redirectTo = '/' } = {}) => {
  const { user, loading, refreshSession, logout } = useAuth();
  const navigate = useNavigate();

  // Attempt cookie-based session restore on mount — redirect to login only if session is truly gone
  useEffect(() => {
    if (!user && !loading) {
      refreshSession().then((result) => {
        if (!result && redirectTo) {
          navigate(redirectTo);
        }
      });
    }
  }, [user, loading, refreshSession, navigate, redirectTo]);

  return { user, loading, logout };
};

export default useAuthSession;

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const useAuthSession = ({ redirectTo = '/' } = {}) => {
  const { user, loading, refreshSession, logout } = useAuth();
  const navigate = useNavigate();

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

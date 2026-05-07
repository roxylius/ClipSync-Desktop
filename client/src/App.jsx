import React from 'react';
import { Routes, Route } from 'react-router-dom';
import './App.css';
import { AuthProvider } from './context/AuthContext';
import Signup from './components/signup';
import ClipB from './components/clipboard';

function App() {
  return (
    //AuthProvider wraps all routes so auth state is available everywhere via useAuth()
    <AuthProvider>
      <Routes>
        <Route exact path="/" element={<Signup />} />
        {/* isLoginRoute sets initial form state — same component handles both login and signup */}
        <Route path="/login" element={<Signup isLoginRoute />} />
        <Route path="/clipboard" element={<ClipB />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;

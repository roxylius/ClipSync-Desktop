import React from 'react';
import { Routes, Route } from 'react-router-dom';
import './App.css';
import { AuthProvider } from './context/AuthContext';
import Signup from './components/signup';
import ClipB from './components/clipboard';

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route exact path="/" element={<Signup />} />
        <Route path="/login" element={<Signup isLoginRoute />} />
        <Route path="/clipboard" element={<ClipB />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;

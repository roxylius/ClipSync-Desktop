import React, { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import './App.css';
import { AuthProvider } from './context/AuthContext';
import Signup from './components/signup';
import ClipB from './components/clipboard';
import ErrorBoundary from './components/ErrorBoundary';

const DesignMockups = React.lazy(() => import('./mockups/DesignMockups'));

function MockupRoute() {
  return (
    <Suspense fallback={null}>
      <DesignMockups />
    </Suspense>
  );
}

function App() {
  return (
    //AuthProvider wraps all routes so auth state is available everywhere via useAuth()
    <ErrorBoundary>
      <AuthProvider>
        <Routes>
          <Route exact path="/" element={<Signup />} />
          {/* isLoginRoute sets initial form state — same component handles both login and signup */}
          <Route path="/login" element={<Signup isLoginRoute />} />
          <Route path="/clipboard" element={<ClipB />} />
          <Route path="/mockups" element={<MockupRoute />} />
          <Route path="/design-mockups" element={<MockupRoute />} />
        </Routes>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;

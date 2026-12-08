import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SplashScreen from './components/SplashScreen';
import Dashboard from './pages/Dashboard';
import ExpenseTracker from './pages/ExpenseTracker';
import Login from './pages/Login';
import Signup from './pages/Signup';
import TransactionDetails from './pages/TransactionDetails';
import NotFound from './pages/NotFound';
import Receipts from './pages/Receipts';
import Chatbot from './components/Chatbot';

const isTokenActive = (token) => {
  try {
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) return false;

    const base64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const bytes = Uint8Array.from(decoded, character => character.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return Number.isFinite(payload.exp) && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

const clearStoredSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

const OAuthCallback = () => {
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const encodedUser = params.get('user');
    const authError = params.get('error');

    if (authError) {
      setError(authError === 'google_oauth_not_configured'
        ? 'Google login is not configured yet.'
        : 'Google login failed. Please try again.');
      return;
    }

    try {
      if (!token || !encodedUser) throw new Error('Missing OAuth response.');
      const base64 = encodedUser.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const decoded = atob(padded);
      const bytes = Uint8Array.from(decoded, character => character.charCodeAt(0));
      const user = JSON.parse(new TextDecoder().decode(bytes));
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      window.location.replace('/expense-tracker');
    } catch {
      setError('Google login failed. Please try again.');
    }
  }, []);

  return error
    ? <Navigate to={`/login?error=${encodeURIComponent(error)}`} replace />
    : null;
};

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');

  if (!token || !isTokenActive(token)) {
    clearStoredSession();
    return <Navigate to="/login" replace />;
  }

  return children;
};

const HomeRoute = () => {
  const token = localStorage.getItem('token');

  if (token && isTokenActive(token)) {
    return <Navigate to="/expense-tracker" replace />;
  }

  if (token) clearStoredSession();
  return <Dashboard />;
};

const App = () => {
  const [showSplash, setShowSplash] = useState(() => {
    return !sessionStorage.getItem('splashShown');
  });

  const handleSplashComplete = () => {
    sessionStorage.setItem('splashShown', 'true');
    setShowSplash(false);
  };

  if (showSplash) return <SplashScreen onComplete={handleSplashComplete} />;

  return (
    <BrowserRouter>
      <Routes>
        
        <Route path="/login"  element={<Login />} />
        
        <Route path="/signup" element={<Signup />} />

        <Route path="/oauth/callback" element={<OAuthCallback />} />

        <Route path="/" element={<HomeRoute />} />

        <Route path="/expense-tracker" element={
          <ProtectedRoute><ExpenseTracker /></ProtectedRoute>
        } />

        <Route path="/transaction/:id" element={
          <ProtectedRoute><TransactionDetails /></ProtectedRoute>
        } />

        <Route path="*" element={<NotFound />} />

        <Route path="/receipts" element={
          <ProtectedRoute><Receipts /></ProtectedRoute>
        } />

      </Routes>
      <Chatbot />
    </BrowserRouter>
  );
};

export default App;
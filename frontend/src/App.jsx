import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SplashScreen from './components/SplashScreen';
import Dashboard from './pages/Dashboard';
import ExpenseTracker from './pages/ExpenseTracker';
import Login from './pages/Login';
import Signup from './pages/Signup';
import TransactionDetails from './pages/TransactionDetails';
import NotFound from './pages/NotFound';
import Receipts from './pages/Receipts';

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
    </BrowserRouter>
  );
};

export default App;
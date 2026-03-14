import { useState, useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { router } from './routes';
import { LoginScreen } from './components/LoginScreen';
import { AppProvider } from './context/AppContext';
import { api } from '../lib/api';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Don't check session if we're on the auth callback page
    if (window.location.pathname === '/auth/callback') {
      setIsLoading(false);
      return;
    }
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      await api.auth.getSession();
      setIsLoggedIn(true);
    } catch (error) {
      setIsLoggedIn(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = () => {
    // Redirect to Discord OAuth - handled in LoginScreen
  };

  // Always allow auth callback route to render
  if (window.location.pathname === '/auth/callback') {
    return (
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  );
}
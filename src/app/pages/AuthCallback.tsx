import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '../../lib/api';

export function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get('code');
    
    if (!code) {
      setError('No authorization code received');
      return;
    }

    handleCallback(code);
  }, [searchParams]);

  const handleCallback = async (code: string) => {
    try {
      await api.auth.callback(code);
      // Successfully authenticated, redirect to dashboard
      window.location.href = '/';
    } catch (err: any) {
      console.error('Authentication error:', err);
      // Even if callback fails, check if session was created
      try {
        await api.auth.getSession();
        // Session exists, redirect anyway
        window.location.href = '/';
      } catch {
        // No session, show error and redirect to login
        setError(err.message || 'Authentication failed');
        setTimeout(() => window.location.href = '/', 3000);
      }
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center px-6">
      <div className="text-center">
        {error ? (
          <>
            <div className="text-red-500 text-xl mb-4">❌ {error}</div>
            <div className="text-white/60">Redirecting to login...</div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4"></div>
            <div className="text-white text-xl">Authenticating with Discord...</div>
          </>
        )}
      </div>
    </div>
  );
}

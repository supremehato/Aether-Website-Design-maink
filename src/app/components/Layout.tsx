import { Outlet, NavLink, useNavigate } from 'react-router';
import { Home, ShoppingCart, Grid3x3, User, DollarSign, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../../lib/api';

export function Layout() {
  const { balance, loading } = useApp();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.auth.logout();
      window.location.href = '/';
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-blue-500/10 bg-black">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-500 rounded-sm flex items-center justify-center">
              <span className="text-white font-bold text-xl">A</span>
            </div>
            <h1 className="text-2xl font-bold">Aether</h1>
            <div className="ml-4 flex items-center gap-2 bg-blue-500/5 border border-blue-500/20 px-3 py-1 rounded-sm">
              <DollarSign className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-mono">${balance.toFixed(2)}</span>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-sm transition-colors ${isActive
                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                  : 'text-white/60 hover:text-blue-400 hover:bg-blue-500/5'
                }`
              }
            >
              <Home className="w-4 h-4" />
              Dashboard
            </NavLink>

            <NavLink
              to="/purchase"
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-sm transition-colors ${isActive
                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                  : 'text-white/60 hover:text-blue-400 hover:bg-blue-500/5'
                }`
              }
            >
              <ShoppingCart className="w-4 h-4" />
              Purchase
            </NavLink>

            <NavLink
              to="/slots"
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-sm transition-colors ${isActive
                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                  : 'text-white/60 hover:text-blue-400 hover:bg-blue-500/5'
                }`
              }
            >
              <Grid3x3 className="w-4 h-4" />
              Slots
            </NavLink>

            <NavLink
              to="/account"
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-sm transition-colors ${isActive
                  ? 'bg-blue-500 text-white font-medium'
                  : 'text-white/60 hover:text-blue-400 hover:bg-blue-500/5'
                }`
              }
            >
              <User className="w-4 h-4" />
              Account
            </NavLink>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-sm transition-colors text-white/60 hover:text-blue-400 hover:bg-blue-500/5 ml-2"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </nav>
        </div>
      </header>

      {/* Page Content */}
      <main>
        <Outlet />
      </main>
    </div>
  );
}
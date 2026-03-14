import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { User, Calendar, CreditCard, Clock, LogOut, RefreshCw, CheckCircle, XCircle, Loader2, Pause, DollarSign, Plus, Minus, Grid3X3, Search, Ban, ScrollText, MinusCircle, Users, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../../lib/api';
import { CryptoPaymentModal } from '../components/CryptoPaymentModal';

interface PendingTransaction {
  id: string;
  amount: number;
  description: string;
  created_at: string;
}

export function Account() {
  const { user, balance, bookings, slots, isPaused, refreshData } = useApp();
  const [showCryptoPayment, setShowCryptoPayment] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [pendingPayments, setPendingPayments] = useState<PendingTransaction[]>([]);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [creditUsername, setCreditUsername] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditLoading, setCreditLoading] = useState(false);
  const [creditMessage, setCreditMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Admin tools state
  const [lookupUsername, setLookupUsername] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [creditLogs, setCreditLogs] = useState<any[]>([]);
  const [creditLogsLoading, setCreditLogsLoading] = useState(false);
  const [creditLogsOpen, setCreditLogsOpen] = useState(false);

  const [cancelUsername, setCancelUsername] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelMessage, setCancelMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [removeCredUsername, setRemoveCredUsername] = useState('');
  const [removeCredAmount, setRemoveCredAmount] = useState('');
  const [removeCredLoading, setRemoveCredLoading] = useState(false);
  const [removeCredMessage, setRemoveCredMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [allBalances, setAllBalances] = useState<any[]>([]);
  const [allBalancesLoading, setAllBalancesLoading] = useState(false);
  const [allBalancesOpen, setAllBalancesOpen] = useState(false);

  const totalSpent = bookings.reduce((sum, booking) => sum + booking.cost, 0);
  const totalSessions = bookings.length;
  const avgDuration = totalSessions > 0 ? (bookings.reduce((sum, b) => sum + b.hours, 0) / totalSessions).toFixed(1) : '0.0';

  // Handle ?payment=success/cancelled query param
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    if (paymentStatus === 'success') {
      setPaymentNotice('Payment was sent! Verifying your payment status...');
      // Auto-verify pending payments
      loadAndVerifyPending();
      // Clean up URL
      setSearchParams({}, { replace: true });
    } else if (paymentStatus === 'cancelled') {
      setPaymentNotice('Payment was cancelled.');
      setSearchParams({}, { replace: true });
    }
  }, []);

  // Load pending payments on mount
  useEffect(() => {
    loadPendingPayments();
  }, []);

  // Check if user is admin via server-side check (NEVER hardcode admin list in frontend!)
  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const res = await fetch('/api/admin/check');
        const data = await res.json();
        setIsAdmin(data.isAdmin === true);
      } catch {
        setIsAdmin(false);
      }
    };
    if (user) {
      checkAdmin();
    }
  }, [user]);

  const loadPendingPayments = async () => {
    try {
      const data = await api.payment.getPendingPayments();
      setPendingPayments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load pending payments:', err);
    }
  };

  const loadAndVerifyPending = async () => {
    try {
      const data = await api.payment.getPendingPayments();
      const pending = Array.isArray(data) ? data : [];
      setPendingPayments(pending);

      // Try to verify each pending payment
      for (const tx of pending) {
        await handleVerifyPayment(tx.id);
      }
    } catch (err) {
      console.error('Failed to verify payments:', err);
    }
  };

  const handleVerifyPayment = async (transactionId: string) => {
    setVerifyingId(transactionId);
    setVerifyMessage(null);
    try {
      const result = await api.payment.verifyPayment(transactionId);

      if (result.status === 'completed') {
        setVerifyMessage({ type: 'success', text: result.message || 'Payment confirmed and credited!' });
        refreshData();
        // Remove from pending list
        setPendingPayments(prev => prev.filter(p => p.id !== transactionId));
      } else if (result.status === 'failed') {
        setVerifyMessage({ type: 'error', text: result.message || 'Payment failed.' });
        setPendingPayments(prev => prev.filter(p => p.id !== transactionId));
      } else {
        setVerifyMessage({ type: 'info', text: result.message || 'Payment still pending. Please wait.' });
      }
    } catch (err: any) {
      setVerifyMessage({ type: 'error', text: err.message || 'Verification failed.' });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleTogglePause = async () => {
    try {
      const response = await fetch('/api/admin/pause', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const result = await response.json();
      if (result.success) {
        alert(result.message);
        refreshData(); // This updates isPaused in context for ALL pages
      } else {
        alert('Failed to toggle pause: ' + (result.error || 'Unknown error'));
      }
    } catch (error) {
      alert('Failed to toggle pause: ' + (error as Error).message);
    }
  };

  const handleLogout = async () => {
    try {
      await api.auth.logout();
      window.location.href = '/';
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-12">
        <h1 className="text-5xl font-bold mb-4">Account</h1>
        <p className="text-xl text-white/60 max-w-2xl">
          Manage your profile, view subscription details, and track your usage history.
        </p>
      </div>

      {/* Payment Notice Banner */}
      {paymentNotice && (
        <div className="mb-8 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-between">
          <p className="text-white">{paymentNotice}</p>
          <button onClick={() => setPaymentNotice(null)} className="text-white/60 hover:text-white ml-4">✕</button>
        </div>
      )}

      {/* Verify Message */}
      {verifyMessage && (
        <div className={`mb-8 p-4 rounded-lg flex items-center gap-3 ${verifyMessage.type === 'success' ? 'bg-green-500/10 border border-green-500/30 text-green-400' :
          verifyMessage.type === 'error' ? 'bg-red-500/10 border border-red-500/30 text-red-400' :
            'bg-blue-500/10 border border-blue-500/30 text-blue-400'
          }`}>
          {verifyMessage.type === 'success' && <CheckCircle className="w-5 h-5 shrink-0" />}
          {verifyMessage.type === 'error' && <XCircle className="w-5 h-5 shrink-0" />}
          {verifyMessage.type === 'info' && <RefreshCw className="w-5 h-5 shrink-0" />}
          <p>{verifyMessage.text}</p>
          <button onClick={() => setVerifyMessage(null)} className="ml-auto opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-blue-500/20 rounded-lg p-8 bg-black">
            <h2 className="text-2xl font-bold mb-6">Profile Information</h2>

            <div className="flex items-center gap-6 mb-8">
              <div className="w-20 h-20 bg-blue-500/10 rounded-sm flex items-center justify-center overflow-hidden">
                {user?.avatar ? (
                  <img
                    src={`https://cdn.discordapp.com/avatars/${user.discord_id}/${user.avatar}.png?size=128`}
                    alt={user.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-10 h-10 text-white/60" />
                )}
              </div>
              <div>
                <h3 className="text-xl font-bold mb-1">{user?.username || 'Elite Member'}</h3>
                <p className="text-white/60">Discord User</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-blue-500/10">
                <svg className="w-5 h-5 text-blue-400" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515a.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0a12.64 12.64 0 0 0-.617-1.25a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057a19.9 19.9 0 0 0 5.993 3.03a.078.078 0 0 0 .084-.028a14.09 14.09 0 0 0 1.226-1.994a.076.076 0 0 0-.041-.106a13.107 13.107 0 0 1-1.872-.892a.077.077 0 0 1-.008-.128a10.2 10.2 0 0 0 .372-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127a12.299 12.299 0 0 1-1.873.892a.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028a19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.956-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.955-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
                <div className="flex-1">
                  <div className="text-sm text-white/60">Discord</div>
                  <div className="font-medium">{user?.username}#{user?.discriminator || '0'}</div>
                </div>
              </div>

              <div className="flex items-center gap-4 pb-4 border-b border-blue-500/10">
                <Calendar className="w-5 h-5 text-blue-400" />
                <div className="flex-1">
                  <div className="text-sm text-white/60">Member Since</div>
                  <div className="font-medium">
                    {user?.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 pb-4 border-b border-blue-500/10">
                <Clock className="w-5 h-5 text-blue-400" />
                <div className="flex-1">
                  <div className="text-sm text-white/60">Total Hours</div>
                  <div className="font-medium">{bookings.reduce((sum, b) => sum + b.hours, 0)}h</div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <CreditCard className="w-5 h-5 text-blue-400" />
                <div className="flex-1">
                  <div className="text-sm text-white/60">Payment Methods</div>
                  <div className="font-medium">PayPal, ETH, BTC, LTC</div>
                </div>
              </div>
            </div>
          </div>

          {/* Pending Payments */}
          {pendingPayments.length > 0 && (
            <div className="border border-yellow-500/30 rounded-lg p-8 bg-yellow-500/5">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold">Pending Payments</h2>
                <div className="flex items-center gap-3">
                  <button
                    onClick={async () => {
                      try {
                        await api.payment.clearPendingPayments();
                        setPendingPayments([]);
                      } catch (err) {
                        console.error('Failed to clear pending:', err);
                      }
                    }}
                    className="text-sm text-white/40 hover:text-red-400 transition-colors"
                  >
                    Clear All
                  </button>
                  <button
                    onClick={loadAndVerifyPending}
                    className="text-sm text-white/60 hover:text-white flex items-center gap-2 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Verify All
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {pendingPayments.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between p-4 bg-black/50 rounded-lg border border-white/10">
                    <div>
                      <div className="font-medium">${parseFloat(String(tx.amount)).toFixed(2)} deposit</div>
                      <div className="text-sm text-white/40">{tx.description}</div>
                      <div className="text-xs text-white/30 mt-1">
                        {new Date(tx.created_at).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={() => handleVerifyPayment(tx.id)}
                      disabled={verifyingId === tx.id}
                      className="bg-blue-500 text-white px-4 py-2 rounded-sm text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {verifyingId === tx.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Checking...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4" />
                          Verify
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-white/40 text-xs mt-4">
                If your payment was sent but not credited, click "Verify" to check directly with NOWPayments.
              </p>
            </div>
          )}

          {/* Usage History */}
          <div className="border border-blue-500/20 rounded-lg p-8 bg-blue-500/5">
            <h2 className="text-2xl font-bold mb-6">Usage History</h2>
            {bookings.length > 0 ? (
              <div className="space-y-4">
                {bookings.map((booking, index) => (
                  <div
                    key={booking.id}
                    className={`flex items-center justify-between py-4 ${index < bookings.length - 1 ? 'border-b border-white/10' : ''
                      }`}
                  >
                    <div>
                      <div className="font-medium">
                        {booking.hours} hours session
                        {booking.status === 'active' && (
                          <span className="ml-2 text-xs bg-blue-500/10 px-2 py-1 rounded-sm">Active</span>
                        )}
                      </div>
                      <div className="text-sm text-white/60">
                        Slot #{booking.slotId} • {booking.date}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">${booking.cost.toFixed(2)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-white/60 text-center py-8">No bookings yet</p>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="border border-blue-500/20 rounded-lg p-6 bg-black">
            <h3 className="font-bold mb-4">Current Balance</h3>
            <div className="text-4xl font-bold mb-2">${balance.toFixed(2)}</div>
            <p className="text-white/60 text-sm mb-4">Available for bookings</p>

            <button
              onClick={() => setShowCryptoPayment(true)}
              className="w-full bg-blue-500 text-white py-3 rounded-sm hover:bg-blue-600 transition-colors font-medium"
            >
              Add Funds (Crypto)
            </button>
          </div>

          <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
            <h3 className="font-bold mb-4">Quick Stats</h3>
            <div className="space-y-4">
              <div>
                <div className="text-sm text-white/60 mb-1">Total Spent</div>
                <div className="text-2xl font-bold">${totalSpent.toFixed(2)}</div>
              </div>
              <div>
                <div className="text-sm text-white/60 mb-1">Sessions</div>
                <div className="text-2xl font-bold">{totalSessions}</div>
              </div>
              <div>
                <div className="text-sm text-white/60 mb-1">Avg. Duration</div>
                <div className="text-2xl font-bold">{avgDuration}h</div>
              </div>
            </div>
          </div>

          <div className="border border-blue-500/20 rounded-lg p-6 bg-black">
            <h3 className="font-bold mb-4">Account Actions</h3>
            <div className="space-y-3">
              {isAdmin && (
                <>
                  <button
                    onClick={handleTogglePause}
                    className={`w-full border px-4 py-3 rounded-sm transition-colors text-left flex items-center gap-2 ${isPaused
                      ? 'border-red-500/30 text-red-400 bg-red-500/10 hover:bg-red-500/20'
                      : 'border-yellow-500/30 text-yellow-400 bg-yellow-500/10 hover:bg-yellow-500/20'
                      }`}
                  >
                    <Pause className="w-4 h-4" />
                    {isPaused ? 'Unpause All Slots' : 'Pause All Slots'}
                  </button>

                  {/* Add Credits */}
                  <div className="border border-blue-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                      <DollarSign className="w-4 h-4" />
                      Add Credits
                    </div>
                    <input
                      type="text"
                      placeholder="Discord username"
                      value={creditUsername}
                      onChange={(e) => setCreditUsername(e.target.value)}
                      className="w-full bg-blue-500/5 border border-blue-500/10 rounded-sm px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-blue-500/30"
                    />
                    <input
                      type="number"
                      placeholder="Amount ($)"
                      value={creditAmount}
                      onChange={(e) => setCreditAmount(e.target.value)}
                      min="0.01"
                      step="0.01"
                      className="w-full bg-blue-500/5 border border-blue-500/10 rounded-sm px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-blue-500/30"
                    />
                    <button
                      disabled={creditLoading || !creditUsername.trim() || !creditAmount}
                      onClick={async () => {
                        setCreditLoading(true);
                        setCreditMessage(null);
                        try {
                          const res = await fetch('/api/admin/add-credits', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ username: creditUsername.trim(), amount: parseFloat(creditAmount) })
                          });
                          const data = await res.json();
                          if (data.success) {
                            setCreditMessage({ type: 'success', text: data.message });
                            setCreditUsername('');
                            setCreditAmount('');
                            refreshData();
                          } else {
                            setCreditMessage({ type: 'error', text: data.error || 'Failed' });
                          }
                        } catch {
                          setCreditMessage({ type: 'error', text: 'Request failed' });
                        } finally {
                          setCreditLoading(false);
                        }
                      }}
                      className="w-full bg-blue-500 text-white py-2 rounded-sm text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {creditLoading ? 'Adding...' : 'Add Credits'}
                    </button>
                    {creditMessage && (
                      <p className={`text-xs ${creditMessage.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                        {creditMessage.text}
                      </p>
                    )}
                  </div>

                  {/* Manage Slots */}
                  <div className="border border-blue-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                      <Grid3X3 className="w-4 h-4" />
                      Manage Slots
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-white/60">Current slots: <span className="text-white font-medium">{slots.length}</span></span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            try {
                              const res = await fetch('/api/admin/remove-slot', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
                              const data = await res.json();
                              if (data.success) { alert(data.message); refreshData(); }
                              else alert(data.error || 'Failed');
                            } catch { alert('Request failed'); }
                          }}
                          className="w-8 h-8 border border-blue-500/20 rounded-sm flex items-center justify-center hover:bg-blue-500/10 transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              const res = await fetch('/api/admin/add-slot', { method: 'POST', headers: { 'Content-Type': 'application/json' } });
                              const data = await res.json();
                              if (data.success) { alert(data.message); refreshData(); }
                              else alert(data.error || 'Failed');
                            } catch { alert('Request failed'); }
                          }}
                          className="w-8 h-8 border border-blue-500/20 rounded-sm flex items-center justify-center hover:bg-blue-500/10 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* User Lookup */}
                  <div className="border border-blue-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                      <Search className="w-4 h-4" />
                      User Lookup
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Discord username"
                        value={lookupUsername}
                        onChange={(e) => setLookupUsername(e.target.value)}
                        className="flex-1 bg-blue-500/5 border border-blue-500/10 rounded-sm px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-blue-500/30"
                      />
                      <button
                        disabled={lookupLoading || !lookupUsername.trim()}
                        onClick={async () => {
                          setLookupLoading(true);
                          setLookupError(null);
                          setLookupResult(null);
                          try {
                            const res = await fetch('/api/admin/lookup-user', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ username: lookupUsername.trim() })
                            });
                            const data = await res.json();
                            if (data.success) {
                              setLookupResult(data);
                            } else {
                              setLookupError(data.error || 'Not found');
                            }
                          } catch {
                            setLookupError('Request failed');
                          } finally {
                            setLookupLoading(false);
                          }
                        }}
                        className="bg-blue-500 text-white px-4 py-2 rounded-sm text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50"
                      >
                        {lookupLoading ? '...' : 'Search'}
                      </button>
                    </div>
                    {lookupError && <p className="text-xs text-red-400">{lookupError}</p>}
                    {lookupResult && (
                      <div className="bg-black/50 border border-blue-500/10 rounded-sm p-3 space-y-3 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">User</span>
                          <span className="font-medium">{lookupResult.user.username}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Discord ID</span>
                          <span className="font-mono text-xs text-white/40">{lookupResult.user.discord_id}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Balance</span>
                          <span className="font-bold text-blue-400">${lookupResult.user.balance.toFixed(2)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-white/60">Joined</span>
                          <span className="text-xs text-white/40">{new Date(lookupResult.user.created_at).toLocaleDateString()}</span>
                        </div>

                        {lookupResult.bookings.length > 0 && (
                          <div className="pt-2 border-t border-blue-500/10">
                            <div className="text-xs text-white/40 mb-2">Bookings ({lookupResult.bookings.length})</div>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {lookupResult.bookings.map((b: any) => (
                                <div key={b.id} className="flex items-center justify-between text-xs">
                                  <span className="text-white/60">Slot #{b.slotId} • {b.hours}h • ${b.cost.toFixed(2)}</span>
                                  <span className={b.status === 'active' ? 'text-blue-400' : 'text-white/30'}>{b.status}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {lookupResult.credits.length > 0 && (
                          <div className="pt-2 border-t border-blue-500/10">
                            <div className="text-xs text-white/40 mb-2">Admin Credits ({lookupResult.credits.length})</div>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {lookupResult.credits.map((c: any) => (
                                <div key={c.id} className="flex items-center justify-between text-xs">
                                  <span className="text-white/60 truncate mr-2">{c.description}</span>
                                  <span className={c.amount >= 0 ? 'text-green-400' : 'text-red-400'}>
                                    {c.amount >= 0 ? '+' : ''}${c.amount.toFixed(2)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {lookupResult.payments && lookupResult.payments.length > 0 && (
                          <div className="pt-2 border-t border-blue-500/10">
                            <div className="text-xs text-white/40 mb-2">Payments ({lookupResult.payments.length})</div>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {lookupResult.payments.map((p: any) => (
                                <div key={p.id} className="flex items-center justify-between text-xs">
                                  <span className="text-white/60 truncate mr-2">{p.description}</span>
                                  <span className={p.amount >= 0 ? 'text-green-400' : 'text-orange-400'}>
                                    {p.amount >= 0 ? '+' : ''}${Math.abs(p.amount).toFixed(2)}
                                    <span className="text-white/20 ml-1">{p.type === 'deposit' ? '↑' : '↓'}</span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <button
                          onClick={() => { setLookupResult(null); setLookupUsername(''); }}
                          className="w-full text-xs text-white/40 hover:text-white/60 mt-1"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Credit Logs */}
                  <div className="border border-blue-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                        <ScrollText className="w-4 h-4" />
                        Credit Logs
                      </div>
                      <button
                        disabled={creditLogsLoading}
                        onClick={async () => {
                          if (creditLogsOpen) {
                            setCreditLogsOpen(false);
                            return;
                          }
                          setCreditLogsLoading(true);
                          try {
                            const res = await fetch('/api/admin/credit-logs');
                            const data = await res.json();
                            if (data.success) {
                              setCreditLogs(data.logs);
                              setCreditLogsOpen(true);
                            }
                          } catch { /* ignore */ } finally {
                            setCreditLogsLoading(false);
                          }
                        }}
                        className="text-xs text-blue-400 hover:text-blue-300"
                      >
                        {creditLogsLoading ? '...' : creditLogsOpen ? 'Hide' : 'View'}
                      </button>
                    </div>
                    {creditLogsOpen && (
                      <div className="bg-black/50 border border-blue-500/10 rounded-sm p-3 max-h-48 overflow-y-auto space-y-2">
                        {creditLogs.length === 0 ? (
                          <p className="text-xs text-white/30 text-center py-2">No credit logs yet</p>
                        ) : (
                          creditLogs.map((log: any) => (
                            <div key={log.id} className="flex items-start justify-between text-xs gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="text-white/60 truncate">{log.description}</div>
                                <div className="text-white/30">{log.date}</div>
                              </div>
                              <span className={`shrink-0 font-medium ${log.amount >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                {log.amount >= 0 ? '+' : ''}${log.amount.toFixed(2)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Cancel Booking */}
                  <div className="border border-red-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                      <Ban className="w-4 h-4 text-red-400" />
                      Cancel User Booking
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Discord username"
                        value={cancelUsername}
                        onChange={(e) => setCancelUsername(e.target.value)}
                        className="flex-1 bg-red-500/5 border border-red-500/10 rounded-sm px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-red-500/30"
                      />
                      <button
                        disabled={cancelLoading || !cancelUsername.trim()}
                        onClick={async () => {
                          if (!confirm(`Cancel ${cancelUsername.trim()}'s active booking?`)) return;
                          setCancelLoading(true);
                          setCancelMessage(null);
                          try {
                            const res = await fetch('/api/admin/cancel-booking', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ username: cancelUsername.trim() })
                            });
                            const data = await res.json();
                            if (data.success) {
                              setCancelMessage({ type: 'success', text: data.message });
                              setCancelUsername('');
                              refreshData();
                            } else {
                              setCancelMessage({ type: 'error', text: data.error || 'Failed' });
                            }
                          } catch {
                            setCancelMessage({ type: 'error', text: 'Request failed' });
                          } finally {
                            setCancelLoading(false);
                          }
                        }}
                        className="bg-red-500 text-white px-4 py-2 rounded-sm text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-50"
                      >
                        {cancelLoading ? '...' : 'Cancel'}
                      </button>
                    </div>
                    {cancelMessage && (
                      <p className={`text-xs ${cancelMessage.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                        {cancelMessage.text}
                      </p>
                    )}
                  </div>

                  {/* Remove Credits */}
                  <div className="border border-red-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                      <MinusCircle className="w-4 h-4 text-red-400" />
                      Remove Credits
                    </div>
                    <input
                      type="text"
                      placeholder="Discord username"
                      value={removeCredUsername}
                      onChange={(e) => setRemoveCredUsername(e.target.value)}
                      className="w-full bg-red-500/5 border border-red-500/10 rounded-sm px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-red-500/30"
                    />
                    <input
                      type="number"
                      placeholder="Amount ($)"
                      value={removeCredAmount}
                      onChange={(e) => setRemoveCredAmount(e.target.value)}
                      min="0.01"
                      step="0.01"
                      className="w-full bg-red-500/5 border border-red-500/10 rounded-sm px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-red-500/30"
                    />
                    <button
                      disabled={removeCredLoading || !removeCredUsername.trim() || !removeCredAmount}
                      onClick={async () => {
                        if (!confirm(`Remove $${removeCredAmount} from ${removeCredUsername.trim()}?`)) return;
                        setRemoveCredLoading(true);
                        setRemoveCredMessage(null);
                        try {
                          const res = await fetch('/api/admin/remove-credits', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ username: removeCredUsername.trim(), amount: parseFloat(removeCredAmount) })
                          });
                          const data = await res.json();
                          if (data.success) {
                            setRemoveCredMessage({ type: 'success', text: data.message });
                            setRemoveCredUsername('');
                            setRemoveCredAmount('');
                            refreshData();
                          } else {
                            setRemoveCredMessage({ type: 'error', text: data.error || 'Failed' });
                          }
                        } catch {
                          setRemoveCredMessage({ type: 'error', text: 'Request failed' });
                        } finally {
                          setRemoveCredLoading(false);
                        }
                      }}
                      className="w-full bg-red-500 text-white py-2 rounded-sm text-sm font-medium hover:bg-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {removeCredLoading ? 'Removing...' : 'Remove Credits'}
                    </button>
                    {removeCredMessage && (
                      <p className={`text-xs ${removeCredMessage.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                        {removeCredMessage.text}
                      </p>
                    )}
                  </div>

                  {/* All User Balances */}
                  <div className="border border-blue-500/10 rounded-sm p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                        <Trophy className="w-4 h-4" />
                        All User Balances
                      </div>
                      <button
                        disabled={allBalancesLoading}
                        onClick={async () => {
                          if (allBalancesOpen) {
                            setAllBalancesOpen(false);
                            return;
                          }
                          setAllBalancesLoading(true);
                          try {
                            const res = await fetch('/api/admin/all-balances');
                            const data = await res.json();
                            if (data.success) {
                              setAllBalances(data.users);
                              setAllBalancesOpen(true);
                            }
                          } catch { /* ignore */ } finally {
                            setAllBalancesLoading(false);
                          }
                        }}
                        className="text-xs text-blue-400 hover:text-blue-300"
                      >
                        {allBalancesLoading ? '...' : allBalancesOpen ? 'Hide' : 'View'}
                      </button>
                    </div>
                    {allBalancesOpen && (
                      <div className="bg-black/50 border border-blue-500/10 rounded-sm p-3 max-h-64 overflow-y-auto space-y-1">
                        {allBalances.length === 0 ? (
                          <p className="text-xs text-white/30 text-center py-2">No users found</p>
                        ) : (
                          allBalances.map((u: any, i: number) => (
                            <div key={u.id} className="flex items-center justify-between text-xs py-1 border-b border-blue-500/5 last:border-0">
                              <div className="flex items-center gap-2">
                                <span className={`font-mono w-5 text-right ${i === 0 ? 'text-yellow-400' : i === 1 ? 'text-gray-300' : i === 2 ? 'text-orange-400' : 'text-white/30'
                                  }`}>#{i + 1}</span>
                                <span className="text-white/70">{u.username}</span>
                              </div>
                              <span className={`font-bold ${u.balance > 0 ? 'text-blue-400' : 'text-white/30'}`}>
                                ${u.balance.toFixed(2)}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
              <button className="w-full border border-blue-500/20 text-white/60 px-4 py-3 rounded-sm hover:bg-blue-500/5 transition-colors text-left flex items-center gap-2"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Crypto Payment Modal */}
      <CryptoPaymentModal
        isOpen={showCryptoPayment}
        onClose={() => setShowCryptoPayment(false)}
        onSuccess={() => {
          refreshData();
          loadPendingPayments();
        }}
      />
    </div>
  );
}

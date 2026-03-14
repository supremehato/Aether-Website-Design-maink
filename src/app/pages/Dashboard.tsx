import { ArrowRight, Clock, Users, TrendingUp, Crown, Copy, Check, Key } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useApp } from '../context/AppContext';
import { useState } from 'react';

export function Dashboard() {
  const { user, bookings, slots, isPaused, refreshData } = useApp();
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();



  const totalHours = bookings.reduce((sum, booking) => sum + booking.hours, 0);
  const availableSlots = slots.filter(s => !s.isOccupied).length;
  const recentBookings = bookings.slice(0, 3);
  const activeBooking = bookings.find(b => b.status === 'active');
  const scriptKey = user?.script_key || null;

  const handleCopy = () => {
    if (!scriptKey) return;
    const fullScript = `script_key = "${scriptKey}";
loadstring(game:HttpGet("https://api.luarmor.net/files/v4/loaders/b18575a01bc1a3191b96324e016844b2.lua"))()`;
    navigator.clipboard.writeText(fullScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleResetHwid = async () => {
    if (!scriptKey) return;

    try {
      const response = await fetch('/api/user/reset-hwid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script_key: scriptKey })
      });

      const result = await response.json();
      if (result.success) {
        alert('HWID reset successfully! You may need to re-run the script.');
      } else {
        alert('Failed to reset HWID: ' + (result.error || 'Unknown error'));
      }
    } catch (error) {
      alert('Error resetting HWID: ' + (error as Error).message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      {/* Hero Section */}
      <div className="mb-12">
        <div className="flex items-center gap-4 mb-4">
          <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/30 px-4 py-2 rounded-full">
            <Crown className="w-4 h-4 text-blue-400" />
            <span className="text-sm text-blue-400">Elite Member</span>
          </div>
        </div>
        <h1 className="text-5xl font-bold mb-4">Welcome to Aether</h1>
        <p className="text-xl text-white/60 max-w-2xl">
          Manage your Elite slots, track usage, and access your script keys.
          {isPaused && (
            <span className="block mt-2 text-yellow-400">
              ⚠️ All slots are currently paused - Time is frozen
            </span>
          )}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-blue-500/20 rounded-sm flex items-center justify-center">
              <Clock className="w-5 h-5 text-blue-400" />
            </div>
            <TrendingUp className="w-5 h-5 text-blue-400/40" />
          </div>
          <div className="text-3xl font-bold mb-1">{totalHours}h</div>
          <div className="text-white/60 text-sm">Total Hours Used</div>
        </div>

        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-blue-500/20 rounded-sm flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
          </div>
          <div className="text-3xl font-bold mb-1">{availableSlots}</div>
          <div className="text-white/60 text-sm">Available Slots</div>
        </div>

        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-blue-500/20 rounded-sm flex items-center justify-center">
              <Crown className="w-5 h-5 text-blue-400" />
            </div>
          </div>
          <div className="text-3xl font-bold mb-1">{activeBooking ? 'Elite' : 'None'}</div>
          <div className="text-white/60 text-sm">Current Plan</div>
        </div>

        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 bg-blue-500/20 rounded-sm flex items-center justify-center">
              <span className="text-lg font-bold text-blue-400">$</span>
            </div>
          </div>
          <div className="text-3xl font-bold mb-1">$3.5</div>
          <div className="text-white/60 text-sm">Per Hour Rate</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        <Link
          to="/purchase"
          className="border border-blue-500/20 rounded-lg p-8 bg-black hover:bg-blue-500/5 transition-all group"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-blue-500 rounded-sm flex items-center justify-center">
              <Crown className="w-6 h-6 text-white" />
            </div>
            <ArrowRight className="w-6 h-6 text-blue-400/40 group-hover:text-blue-400 group-hover:translate-x-1 transition-all" />
          </div>
          <h3 className="text-2xl font-bold mb-2">Book Elite Plan</h3>
          <p className="text-white/60">
            Reserve your slot now. Starting at $3.5 for 1 hours minimum.
          </p>
        </Link>

        <Link
          to="/slots"
          className="border border-blue-500/20 rounded-lg p-8 bg-black hover:bg-blue-500/5 transition-all group"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-blue-500/20 rounded-sm flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
            <ArrowRight className="w-6 h-6 text-blue-400/40 group-hover:text-blue-400 group-hover:translate-x-1 transition-all" />
          </div>
          <h3 className="text-2xl font-bold mb-2">View Slot Status</h3>
          <p className="text-white/60">
            Check real-time availability of all 4 elite slots.
          </p>
        </Link>
      </div>

      {/* Your Script Section */}
      <div className="mb-8">
        {scriptKey && activeBooking ? (
          <div className="border border-blue-500/20 rounded-lg p-8 bg-black">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-blue-500 rounded-sm flex items-center justify-center">
                <Key className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-2xl font-bold">Your Script</h2>
            </div>

            <div className="space-y-6">
              {/* Active session info */}
              <div className="flex items-center gap-3 p-4 bg-white/5 border border-white/10 rounded-sm">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse flex-shrink-0" />
                <span className="text-white/80 text-sm">
                  Active session — Slot #{activeBooking.slotId} — {activeBooking.hours}h booked
                </span>
              </div>

              {/* Script key display */}
              <div>
                <div className="text-sm text-white/60 mb-2">Your Script Key</div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-white/5 border border-white/20 rounded-sm px-4 py-3 font-mono text-sm text-white/80 overflow-hidden text-ellipsis whitespace-nowrap">
                    {scriptKey}
                  </div>
                  <button
                    onClick={handleCopy}
                    className="flex-shrink-0 flex items-center gap-2 bg-blue-500 text-white px-4 py-3 rounded-sm hover:bg-blue-600 transition-colors font-medium text-sm"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* Usage instructions */}
              <div className="p-4 bg-white/5 border border-white/10 rounded-sm">
                <div className="text-sm text-white/60 mb-3">Your script code:</div>
                <div className="font-mono text-sm text-white/80 bg-black/40 p-3 rounded-sm border border-white/10">
                  script_key = &quot;{scriptKey}&quot;;<br />
                  loadstring(game:HttpGet(&quot;https://api.luarmor.net/files/v4/loaders/b18575a01bc1a3191b96324e016844b2.lua&quot;))()
                </div>
                <p className="text-xs text-white/40 mt-3">
                  Copy this entire script and paste it into your executor. Your key expires when your session ends.
                </p>

                {/* HWID Reset Button */}
                <button
                  onClick={handleResetHwid}
                  className="mt-3 w-full bg-blue-500/10 border border-blue-500/30 text-blue-400 px-3 py-2 rounded-sm hover:bg-blue-500/20 transition-colors text-sm font-medium"
                >
                  Reset HWID
                </button>
              </div>
            </div>
          </div>
        ) : activeBooking ? (
          <div className="border border-blue-500/20 rounded-lg p-8 bg-black">
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 bg-blue-500/5 border border-blue-500/20 rounded-sm flex items-center justify-center mb-4">
                <Key className="w-8 h-8 text-blue-400/30" />
              </div>
              <h3 className="text-xl font-bold mb-2">License Pending</h3>
              <p className="text-white/60 mb-2">You have an active session on Slot #{activeBooking.slotId}.</p>
              <p className="text-white/40 text-sm">Your script key will appear here once the Luarmor API key is configured correctly in <span className="font-mono">.env</span>.</p>
            </div>
          </div>
        ) : (
          <div className="border border-blue-500/20 rounded-lg p-8 bg-black">
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 bg-blue-500/5 border border-blue-500/20 rounded-sm flex items-center justify-center mb-4">
                <Crown className="w-8 h-8 text-blue-400/30" />
              </div>
              <h3 className="text-xl font-bold mb-2">No Active License</h3>
              <p className="text-white/60 mb-6">Purchase a plan to get your script key</p>
              <Link
                to="/purchase"
                className="bg-blue-500 text-white px-6 py-3 rounded-sm hover:bg-blue-600 transition-colors font-medium"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="border border-blue-500/20 rounded-lg p-8 bg-blue-500/5">
        <h2 className="text-2xl font-bold mb-6">Recent Activity</h2>
        {recentBookings.length > 0 ? (
          <div className="space-y-4">
            {recentBookings.map((booking, index) => (
              <div
                key={booking.id}
                className={`flex items-center justify-between py-4 ${index < recentBookings.length - 1 ? 'border-b border-white/10' : ''
                  }`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-sm flex items-center justify-center">
                    <Clock className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <div className="font-medium">
                      {booking.status === 'active' ? 'Active Session' : 'Booking Completed'}
                    </div>
                    <div className="text-sm text-white/60">
                      {booking.hours} hours - Slot #{booking.slotId}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium">${booking.cost.toFixed(2)}</div>
                  <div className="text-sm text-white/60">{booking.date}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-white/60 text-center py-8">No bookings yet</p>
        )}
      </div>
    </div>
  );
}

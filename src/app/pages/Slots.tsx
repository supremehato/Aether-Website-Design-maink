import { useState, useEffect } from 'react';
import { Clock, User, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useNavigate } from 'react-router';

function LiveCountdown({ endTime, isPaused }: { endTime: string; isPaused: boolean }) {
  // When paused, don't show live countdown — just show "Paused"
  if (isPaused) {
    return <span className="text-yellow-400 font-medium">Paused</span>;
  }

  const [display, setDisplay] = useState('');

  useEffect(() => {
    function update() {
      const msLeft = new Date(endTime).getTime() - Date.now();
      if (msLeft <= 0) {
        setDisplay('0h 0m 0s');
        return;
      }
      const totalSeconds = Math.floor(msLeft / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setDisplay(`${hours}h ${minutes}m ${seconds}s`);
    }
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  return <span>{display}</span>;
}

export function Slots() {
  const { slots, isPaused } = useApp();
  const navigate = useNavigate();

  const occupiedCount = slots.filter(s => s.isOccupied).length;
  const availableCount = slots.length - occupiedCount;

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-12">
        <h1 className="text-5xl font-bold mb-4">Slot Availability</h1>
        <p className="text-xl text-white/60 max-w-2xl">
          Real-time status of all 4 Elite slots. Monitor availability and active sessions.
        </p>
      </div>

      {/* Pause Banner */}
      {isPaused && (
        <div className="mb-8 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg flex items-center gap-3">
          <span className="text-2xl"></span>
          <div>
            <div className="text-yellow-400 font-bold">All Slots Paused</div>
            <div className="text-yellow-400/70 text-sm">Timers are frozen. No time is being consumed during the pause.</div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center gap-3 mb-2">
            <AlertCircle className="w-5 h-5 text-blue-400" />
            <span className="text-sm text-blue-400/60">Total Slots</span>
          </div>
          <div className="text-4xl font-bold">{slots.length}</div>
        </div>

        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle2 className="w-5 h-5 text-blue-400" />
            <span className="text-sm text-blue-400/60">Available</span>
          </div>
          <div className="text-4xl font-bold">{availableCount}</div>
        </div>

        <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5">
          <div className="flex items-center gap-3 mb-2">
            <User className="w-5 h-5 text-blue-400" />
            <span className="text-sm text-blue-400/60">Occupied</span>
          </div>
          <div className="text-4xl font-bold">{occupiedCount}</div>
        </div>
      </div>

      {/* Slots Grid */}
      <div>
        <h2 className="text-2xl font-bold mb-6">Live Slot Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className={`border rounded-lg p-6 transition-all ${slot.isOccupied
                ? 'border-blue-500/20 bg-blue-500/5'
                : 'border-blue-500/40 bg-black'
                }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-sm flex items-center justify-center ${slot.isOccupied ? 'bg-blue-500/10' : 'bg-blue-500'
                    }`}>
                    {slot.isOccupied ? (
                      slot.avatar ? (
                        <img
                          src={`https://cdn.discordapp.com/avatars/${slot.discord_id}/${slot.avatar}.png`}
                          alt={slot.username}
                          className="w-12 h-12 rounded-sm object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                            target.nextElementSibling?.classList.remove('hidden');
                          }}
                        />
                      ) : null
                    ) : null}
                    {(!slot.isOccupied || !slot.avatar) && (
                      <User className="w-6 h-6 text-white" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-lg">Slot #{slot.id}</div>
                    <div className="text-sm text-white/60">
                      {slot.isOccupied ? 'Occupied' : 'Available'}
                    </div>
                  </div>
                </div>

                <div className={`px-4 py-2 rounded-sm text-sm font-medium ${slot.isOccupied
                  ? 'bg-blue-500/10 text-blue-400/60'
                  : 'bg-blue-500 text-white'
                  }`}>
                  {slot.isOccupied ? 'In Use' : 'Open'}
                </div>
              </div>

              {slot.isOccupied ? (
                <div className="space-y-3 pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-white/60">User</span>
                    <span className="font-mono">{slot.username}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/60">Time Remaining</span>
                    <span className="flex items-center gap-2 font-medium">
                      <Clock className="w-4 h-4" />
                      {slot.endTime ? (
                        <LiveCountdown endTime={slot.endTime} isPaused={isPaused} />
                      ) : (
                        slot.timeRemaining || 'N/A'
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/60">Status</span>
                    <div className="flex items-center gap-2">
                      {isPaused ? (
                        <>
                          <div className="w-2 h-2 bg-yellow-400 rounded-full"></div>
                          <span className="text-sm text-yellow-400">Paused</span>
                        </>
                      ) : (
                        <>
                          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                          <span className="text-sm">Active</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-4 border-t border-white/10">
                  <p className="text-white/60 mb-4">
                    This slot is ready for booking. Minimum 1 hour required.
                  </p>
                  <button
                    onClick={() => navigate('/purchase')}
                    className="w-full border border-blue-500/30 text-blue-400 px-4 py-2 rounded-sm hover:bg-blue-500/10 transition-colors"
                  >
                    Reserve This Slot
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Additional Info */}
      <div className="mt-12 border border-blue-500/20 rounded-lg p-8 bg-blue-500/5">
        <h3 className="text-xl font-bold mb-4">About Slots</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-white/60">
          <div>
            <h4 className="text-white font-medium mb-2">How It Works</h4>
            <p className="text-sm">
              Slots are automatically assigned when you complete a purchase. Once your session begins,
              the timer counts down. When time expires, the slot becomes available for the next user.
            </p>
          </div>
          <div>
            <h4 className="text-white font-medium mb-2">Fair Usage</h4>
            <p className="text-sm">
              With only 4 slots available, we ensure fair access to all users. Sessions are strictly
              time-limited to your purchased duration. Book early to guarantee availability.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
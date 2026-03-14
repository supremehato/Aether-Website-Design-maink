import { useState } from 'react';
import { Clock, User, CheckCircle2 } from 'lucide-react';

interface Slot {
  id: number;
  isOccupied: boolean;
  username?: string;
  timeRemaining?: string;
}

export function SlotsDisplay() {
  const [slots] = useState<Slot[]>([
    { id: 1, isOccupied: true, username: 'user_alpha', timeRemaining: '1h 23m' },
    { id: 2, isOccupied: false },
    { id: 3, isOccupied: true, username: 'user_beta', timeRemaining: '2h 45m' },
    { id: 4, isOccupied: false }
  ]);

  const occupiedCount = slots.filter(s => s.isOccupied).length;
  const availableCount = slots.length - occupiedCount;

  return (
    <section id="slots" className="py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">Slot Availability</h2>
          <p className="text-white/60 text-lg">Real-time status of all 4 Elite slots</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="border border-white/20 rounded-lg p-6 bg-white/5">
            <div className="text-4xl font-bold mb-2">{slots.length}</div>
            <div className="text-white/60">Total Slots</div>
          </div>
          <div className="border border-white/20 rounded-lg p-6 bg-white/5">
            <div className="text-4xl font-bold mb-2">{availableCount}</div>
            <div className="text-white/60">Available</div>
          </div>
          <div className="border border-white/20 rounded-lg p-6 bg-white/5">
            <div className="text-4xl font-bold mb-2">{occupiedCount}</div>
            <div className="text-white/60">Occupied</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className={`border rounded-lg p-6 transition-all ${slot.isOccupied
                  ? 'border-white/20 bg-white/5'
                  : 'border-white/40 bg-black'
                }`}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-sm flex items-center justify-center ${slot.isOccupied ? 'bg-white/10' : 'bg-white'
                    }`}>
                    {slot.isOccupied ? (
                      <User className="w-5 h-5 text-white" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-black" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold">Slot #{slot.id}</div>
                    <div className="text-sm text-white/60">
                      {slot.isOccupied ? 'Occupied' : 'Available'}
                    </div>
                  </div>
                </div>

                <div className={`px-3 py-1 rounded-full text-sm ${slot.isOccupied
                    ? 'bg-white/10 text-white/60'
                    : 'bg-white text-black font-medium'
                  }`}>
                  {slot.isOccupied ? 'In Use' : 'Open'}
                </div>
              </div>

              {slot.isOccupied ? (
                <div className="space-y-2 pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/60">User</span>
                    <span className="font-mono">{slot.username}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/60">Time Remaining</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {slot.timeRemaining}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="pt-4 border-t border-white/10">
                  <p className="text-sm text-white/60">
                    This slot is ready for booking. Minimum 1 hour required.
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

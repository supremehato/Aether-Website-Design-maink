import { useState } from 'react';
import { Check, Crown, Plus, Minus, ShoppingCart, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useNavigate } from 'react-router';

export function Purchase() {
  const { slots, bookings, addBooking, balance } = useApp();
  const navigate = useNavigate();
  const [hours, setHours] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const HOURLY_RATE = 3.5;
  const MIN_HOURS = 1;

  const activeBooking = bookings.find(b => b.status === 'active');
  const hasActiveBooking = Boolean(activeBooking);
  const total = hours * HOURLY_RATE;
  const canPurchase = balance >= total;

  const features = [
    'Premium AJ assistance',
    'Guaranteed slot availability',
    'Professional service',
    '1-hour minimum booking',
    'Instant confirmation'
  ];

  const incrementHours = () => setHours(prev => prev + 1);
  const decrementHours = () => setHours(prev => Math.max(MIN_HOURS, prev - 1));

  const handlePurchase = async () => {
    if (hasActiveBooking) {
      // Extend existing booking — backend handles this automatically
      setIsProcessing(true);
      try {
        await addBooking(hours, activeBooking!.slotId);
        alert(`Added ${hours} hours to your active session!\nTotal cost: $${total}`);
        navigate('/slots');
      } catch (error: any) {
        console.error('Extension failed:', error);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // New booking
    const availableSlot = slots.find(s => !s.isOccupied);

    if (!availableSlot) {
      alert('No slots available! Please try again later.');
      return;
    }

    setIsProcessing(true);
    try {
      await addBooking(hours, availableSlot.id);
      alert(`Purchase confirmed! ${hours} hours for $${total}\nAssigned to Slot #${availableSlot.id}`);
      navigate('/slots');
    } catch (error: any) {
      console.error('Purchase failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-12">
        <h1 className="text-5xl font-bold mb-4">Purchase Elite Plan</h1>
        <p className="text-xl text-white/60 max-w-2xl">
          Book your premium AJ service session. Configure duration and complete your purchase.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Plan Details */}
        <div>
          <div className="border border-blue-500/20 rounded-lg p-8 bg-black mb-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-blue-500 rounded-sm flex items-center justify-center">
                <Crown className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold">Elite</h3>
                <p className="text-white/60">Premium AJ Service</p>
              </div>
            </div>

            <div className="mb-8">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold">$3.5</span>
                <span className="text-white/60 text-xl">/ hour</span>
              </div>
              <p className="text-white/60 mt-2">Minimum 1 hour per booking</p>
            </div>

            <div className="space-y-4">
              {features.map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-white/80">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-blue-500/20 rounded-lg p-6 bg-blue-500/5 mb-6">
            <h4 className="font-bold mb-4">Important Information</h4>
            <ul className="space-y-2 text-sm text-white/60">
              <li>• Login via Discord required</li>
              <li>• Slots are assigned automatically after purchase</li>
              <li>• Session starts immediately upon booking</li>
              <li>• You can add more hours to an active session anytime</li>
              <li>• Premium support available 24/7</li>
            </ul>
          </div>
        </div>

        {/* Purchase Form */}
        <div>
          <div className="border border-blue-500/20 rounded-lg p-8 bg-blue-500/5 mb-6">
            <h3 className="text-2xl font-bold mb-6">
              {hasActiveBooking ? 'Add Hours' : 'Configure Booking'}
            </h3>

            {/* Active session notice */}
            {hasActiveBooking && (
              <div className="mb-6 p-4 bg-blue-500/5 border border-blue-500/20 rounded-sm">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-4 h-4 text-blue-400" />
                  <span className="font-medium text-sm">Active Session — Slot #{activeBooking!.slotId}</span>
                </div>
                <p className="text-white/50 text-sm">
                  Hours will be added to your current session.
                </p>
              </div>
            )}

            <div className="mb-8">
              <label className="block text-sm text-white/60 mb-3">Duration (hours)</label>
              <div className="flex items-center gap-4">
                <button
                  onClick={decrementHours}
                  disabled={hours <= MIN_HOURS}
                  className={`w-12 h-12 border rounded-sm flex items-center justify-center transition-colors ${hours <= MIN_HOURS
                    ? 'border-blue-500/10 text-blue-400/20 cursor-not-allowed'
                    : 'border-blue-500/20 hover:bg-blue-500/10'
                    }`}
                >
                  <Minus className="w-5 h-5" />
                </button>

                <div className="flex-1 text-center">
                  <div className="text-4xl font-bold">{hours}</div>
                  <div className="text-white/60 text-sm mt-1">hours</div>
                </div>

                <button
                  onClick={incrementHours}
                  className="w-12 h-12 border border-blue-500/20 rounded-sm hover:bg-blue-500/10 flex items-center justify-center transition-colors"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <p className="text-white/60 text-sm mt-3">Minimum {MIN_HOURS} hours required</p>
            </div>

            <div className="border-t border-white/10 pt-6 mb-6">
              <h4 className="font-bold mb-4">Order Summary</h4>
              <div className="space-y-3">
                <div className="flex justify-between text-white/60">
                  <span>Elite Plan</span>
                  <span>${HOURLY_RATE}/hour</span>
                </div>
                <div className="flex justify-between text-white/60">
                  <span>{hasActiveBooking ? 'Additional Time' : 'Duration'}</span>
                  <span>{hours} hours</span>
                </div>
                <div className="flex justify-between text-white/60">
                  <span>Subtotal</span>
                  <span>${total.toFixed(2)}</span>
                </div>
                <div className="border-t border-white/10 pt-3 flex justify-between items-center">
                  <span className="text-lg font-bold">Total</span>
                  <span className="text-3xl font-bold">${total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {balance < total && (
              <div className="mb-4 p-4 bg-blue-500/5 border border-blue-500/20 rounded-sm text-white/60 text-sm">
                Insufficient balance. Add funds on the Account page.
              </div>
            )}

            <button
              className="w-full bg-blue-500 text-white py-4 rounded-sm hover:bg-blue-600 transition-colors font-medium text-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handlePurchase}
              disabled={isProcessing || !canPurchase}
            >
              <ShoppingCart className="w-5 h-5" />
              {isProcessing
                ? 'Processing...'
                : hasActiveBooking
                  ? `Add ${hours} Hours — $${total.toFixed(2)}`
                  : 'Complete Purchase'
              }
            </button>

            <p className="text-center text-white/60 text-sm mt-4">
              Accepted: ETH • BTC • LTC
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

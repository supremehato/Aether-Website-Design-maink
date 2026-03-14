import { useState } from 'react';
import { X, Plus, Minus, ShoppingCart } from 'lucide-react';

interface PurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PurchaseModal({ isOpen, onClose }: PurchaseModalProps) {
  const [hours, setHours] = useState(2);
  const HOURLY_RATE = 3.5;
  const MIN_HOURS = 1;

  if (!isOpen) return null;

  const total = hours * HOURLY_RATE;

  const incrementHours = () => setHours(prev => prev + 1);
  const decrementHours = () => setHours(prev => Math.max(MIN_HOURS, prev - 1));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      
      <div className="relative bg-black border border-white/20 rounded-lg max-w-2xl w-full p-8">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="mb-8">
          <div className="w-12 h-12 bg-white rounded-sm flex items-center justify-center mb-4">
            <ShoppingCart className="w-6 h-6 text-black" />
          </div>
          <h2 className="text-3xl font-bold mb-2">Purchase Elite Plan</h2>
          <p className="text-white/60">Configure your booking and complete purchase</p>
        </div>

        <div className="space-y-6">
          <div className="border border-white/20 rounded-lg p-6 bg-white/5">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="font-bold text-lg mb-1">Elite Plan</div>
                <div className="text-white/60 text-sm">Premium AJ Service</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold">${HOURLY_RATE}</div>
                <div className="text-white/60 text-sm">per hour</div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-6">
              <label className="block text-sm text-white/60 mb-3">Duration (hours)</label>
              <div className="flex items-center gap-4">
                <button
                  onClick={decrementHours}
                  disabled={hours <= MIN_HOURS}
                  className={`w-12 h-12 border rounded-sm flex items-center justify-center transition-colors ${
                    hours <= MIN_HOURS 
                      ? 'border-white/10 text-white/20 cursor-not-allowed' 
                      : 'border-white/20 hover:bg-white/5'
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
                  className="w-12 h-12 border border-white/20 rounded-sm hover:bg-white/5 flex items-center justify-center transition-colors"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <p className="text-white/60 text-sm mt-3">Minimum {MIN_HOURS} hours required</p>
            </div>
          </div>

          <div className="border border-white/20 rounded-lg p-6 bg-black">
            <div className="space-y-3">
              <div className="flex justify-between text-white/60">
                <span>{hours} hours × ${HOURLY_RATE}/hr</span>
                <span>${total.toFixed(2)}</span>
              </div>
              <div className="border-t border-white/10 pt-3 flex justify-between items-center">
                <span className="text-lg font-bold">Total</span>
                <span className="text-3xl font-bold">${total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <button 
            className="w-full bg-white text-black py-4 rounded-sm hover:bg-white/90 transition-colors font-medium text-lg"
            onClick={() => {
              // Purchase logic would go here
              alert(`Purchase confirmed! ${hours} hours for $${total}`);
              onClose();
            }}
          >
            Complete Purchase
          </button>

          <p className="text-center text-white/60 text-sm">
            You will be assigned to an available slot after purchase
          </p>
        </div>
      </div>
    </div>
  );
}

import { Check, Crown } from 'lucide-react';

interface PlanSectionProps {
  onPurchaseClick: () => void;
}

export function PlanSection({ onPurchaseClick }: PlanSectionProps) {
  const features = [
    'Premium AJ assistance',
    'Guaranteed slot availability',
    'Professional service',
    '2-hour minimum booking',
    'Instant confirmation'
  ];

  return (
    <section id="plan" className="py-20 px-6 bg-white/5">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">Our Exclusive Plan</h2>
          <p className="text-white/60 text-lg">Simple pricing, premium service</p>
        </div>

        <div className="max-w-2xl mx-auto">
          <div className="border border-white/20 rounded-lg p-8 bg-black relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-bl-full"></div>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-white rounded-sm flex items-center justify-center">
                <Crown className="w-6 h-6 text-black" />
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

            <div className="space-y-4 mb-8">
              {features.map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="w-5 h-5 bg-white rounded-full flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 text-black" />
                  </div>
                  <span className="text-white/80">{feature}</span>
                </div>
              ))}
            </div>

            <button
              onClick={onPurchaseClick}
              className="w-full bg-white text-black py-4 rounded-sm hover:bg-white/90 transition-colors font-medium text-lg"
            >
              Purchase Elite Plan
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

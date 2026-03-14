import { ArrowRight, Zap } from 'lucide-react';

interface HeroProps {
  onGetStartedClick: () => void;
}

export function Hero({ onGetStartedClick }: HeroProps) {
  return (
    <section className="pt-32 pb-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-2 rounded-full mb-8">
            <Zap className="w-4 h-4" />
            <span className="text-sm">Premium AJ Service</span>
          </div>
          
          <h1 className="text-6xl font-bold mb-6 leading-tight">
            Experience Elite-Level
            <br />
            <span className="text-white/60">AJ Services</span>
          </h1>
          
          <p className="text-xl text-white/60 mb-12 max-w-2xl mx-auto">
            Premium AJ assistance with guaranteed availability. Elite plan featuring 
            professional service at $5 per hour with a 2-hour minimum booking.
          </p>
          
          <div className="flex items-center justify-center gap-4">
            <button 
              onClick={onGetStartedClick}
              className="bg-white text-black px-8 py-4 rounded-sm hover:bg-white/90 transition-colors flex items-center gap-2 text-lg"
            >
              Get Started
              <ArrowRight className="w-5 h-5" />
            </button>
            <a 
              href="#plan"
              className="border border-white/20 text-white px-8 py-4 rounded-sm hover:bg-white/5 transition-colors text-lg"
            >
              View Plan
            </a>
          </div>

          <div className="mt-16 grid grid-cols-3 gap-8 max-w-3xl mx-auto border-t border-white/10 pt-12">
            <div>
              <div className="text-4xl font-bold mb-2">$5</div>
              <div className="text-white/60">Per Hour</div>
            </div>
            <div>
              <div className="text-4xl font-bold mb-2">2h</div>
              <div className="text-white/60">Minimum</div>
            </div>
            <div>
              <div className="text-4xl font-bold mb-2">4</div>
              <div className="text-white/60">Total Slots</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

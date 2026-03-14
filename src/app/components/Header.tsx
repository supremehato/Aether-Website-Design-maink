import { ShoppingCart } from 'lucide-react';

interface HeaderProps {
  onPurchaseClick: () => void;
}

export function Header({ onPurchaseClick }: HeaderProps) {
  return (
    <header className="border-b border-white/10 bg-black/50 backdrop-blur-sm fixed w-full top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="Aether" className="w-8 h-8" />
          <h1 className="text-2xl font-bold">Aether</h1>
        </div>
        
        <nav className="flex items-center gap-6">
          <a href="#plan" className="text-white/80 hover:text-white transition-colors">
            Plan
          </a>
          <a href="#slots" className="text-white/80 hover:text-white transition-colors">
            Slots
          </a>
          <button 
            onClick={onPurchaseClick}
            className="bg-white text-black px-6 py-2 rounded-sm hover:bg-white/90 transition-colors flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            Purchase
          </button>
        </nav>
      </div>
    </header>
  );
}

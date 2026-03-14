import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../../lib/api';

interface Booking {
  id: string;
  hours: number;
  cost: number;
  slotId: number;
  date: string;
  status: 'completed' | 'active';
  timeRemaining?: string;
}

interface Slot {
  id: number;
  isOccupied: boolean;
  username?: string;
  discord_id?: string;
  avatar?: string;
  timeRemaining?: string;
  endTime?: string;
  bookingId?: string;
}

interface User {
  id: number;
  discord_id: string;
  username: string;
  discriminator: string;
  avatar: string | null;
  email: string | null;
  balance: number;
  created_at: string;
  script_key: string | null;
  luarmor_user_key: string | null;
}

interface AppContextType {
  user: User | null;
  balance: number;
  bookings: Booking[];
  slots: Slot[];
  isPaused: boolean;
  loading: boolean;
  addBooking: (hours: number, slotId: number) => Promise<void>;
  addFunds: (amount: number) => Promise<void>;
  refreshData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState(0);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshData = async () => {
    try {
      const [userProfile, bookingsData, slotsData] = await Promise.all([
        api.user.getProfile(),
        api.bookings.getAll(),
        api.slots.getAll(),
      ]);

      setUser(userProfile);
      setBalance(userProfile.balance);
      setBookings(bookingsData);
      // Slots API now returns { isPaused, slots: [...] }
      if (slotsData && slotsData.slots) {
        setSlots(slotsData.slots);
        setIsPaused(slotsData.isPaused ?? false);
      } else {
        // Fallback for old response format (flat array)
        setSlots(Array.isArray(slotsData) ? slotsData : []);
      }
    } catch (error) {
      console.error('Failed to refresh data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
    // Auto-refresh every 10 seconds to keep pause state + slots synced across all users
    const interval = setInterval(refreshData, 10000);
    return () => clearInterval(interval);
  }, []);

  const addBooking = async (hours: number, slotId: number) => {
    try {
      const result = await api.bookings.create(hours, slotId);
      setBalance(result.balance);
      await refreshData();
    } catch (error: any) {
      alert(error.message || 'Failed to create booking');
      throw error;
    }
  };

  const addFunds = async (_amount: number) => {
    // Backend /balance/add endpoint removed — balance only added via crypto payment or admin
    throw new Error('Direct balance addition is disabled. Use crypto payment or contact admin.');
  };

  return (
    <AppContext.Provider value={{ user, balance, bookings, slots, isPaused, loading, addBooking, addFunds, refreshData }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

// Always use relative URLs - frontend is served by the same Express server
const API_URL = '';

interface ApiResponse<T = any> {
  success?: boolean;
  error?: string;
  [key: string]: any;
}

async function fetchApi<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'API request failed');
  }

  return data;
}

export const api = {
  auth: {
    callback: (code: string) =>
      fetchApi('/api/auth/discord/callback', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),

    getSession: () => fetchApi('/api/auth/session'),

    logout: () =>
      fetchApi('/api/auth/logout', {
        method: 'POST',
      }),
  },

  user: {
    getProfile: () => fetchApi('/api/user/profile'),

    // addBalance removed — balance only added via crypto payment or admin credits

    getStats: () => fetchApi('/api/user/stats'),
  },

  bookings: {
    getAll: () => fetchApi('/api/bookings'),

    create: (hours: number, slotId: number) =>
      fetchApi('/api/bookings/create', {
        method: 'POST',
        body: JSON.stringify({ hours, slotId }),
      }),

    complete: (id: string) =>
      fetchApi(`/api/bookings/${id}/complete`, {
        method: 'POST',
      }),
  },

  slots: {
    getAll: () => fetchApi('/api/slots'),

    getById: (id: number) => fetchApi(`/api/slots/${id}`),
  },
  payment: {
    getCurrencies: () => fetchApi('/api/payment/currencies'),
    getMinAmount: (currency: string) => fetchApi(`/api/payment/min-amount/${currency}`),
    createInvoice: (amount: number, currency: string) =>
      fetchApi('/api/payment/create-invoice', {
        method: 'POST',
        body: JSON.stringify({ amount, currency }),
      }),
    getStatus: (transactionId: string) => fetchApi(`/api/payment/status/${transactionId}`),
    verifyPayment: (transactionId: string) =>
      fetchApi(`/api/payment/verify/${transactionId}`, {
        method: 'POST',
      }),
    getPendingPayments: () => fetchApi('/api/payment/pending'),
    clearPendingPayments: () => fetchApi('/api/payment/clear-pending', { method: 'POST' }),
  },
};

export const discord = {
  getAuthUrl: () => {
    const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID;
    const redirectUri = import.meta.env.VITE_DISCORD_REDIRECT_URI;
    return `https://discord.com/oauth2/authorize?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&scope=identify`;
  },
};

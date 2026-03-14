import { useState, useEffect, useRef } from 'react';
import { X, Loader2, CheckCircle, Copy, Check } from 'lucide-react';
import { api } from '../../lib/api';

interface CryptoPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function CryptoPaymentModal({ isOpen, onClose, onSuccess }: CryptoPaymentModalProps) {
  const [amount, setAmount] = useState('10');
  const [currency, setCurrency] = useState('btc');
  const [currencies] = useState<string[]>(['btc', 'ltc', 'eth']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paymentData, setPaymentData] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState(1260); // 21 minutes
  const [verifyStatus, setVerifyStatus] = useState<string | null>(null);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup on unmount or close
  useEffect(() => {
    if (!isOpen) {
      stopPolling();
    }
    return () => stopPolling();
  }, [isOpen]);

  // Timer for payment expiration
  useEffect(() => {
    if (paymentData && timeLeft > 0 && !paymentConfirmed) {
      const timer = setTimeout(() => {
        setTimeLeft(timeLeft - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0 && paymentData && !paymentConfirmed) {
      setPaymentData(null);
      setTimeLeft(1260);
      setError('Payment expired. Please create a new payment.');
      stopPolling();
    }
  }, [paymentData, timeLeft, paymentConfirmed]);

  // Start auto-polling when we have payment data
  useEffect(() => {
    if (paymentData?.transaction_id && !paymentConfirmed) {
      startPolling(paymentData.transaction_id);
    }
    return () => stopPolling();
  }, [paymentData?.transaction_id, paymentConfirmed]);

  const startPolling = (transactionId: string) => {
    stopPolling();
    // Poll every 15 seconds
    pollIntervalRef.current = setInterval(async () => {
      try {
        const result = await api.payment.verifyPayment(transactionId);
        if (result.status === 'completed') {
          setPaymentConfirmed(true);
          setVerifyStatus('confirmed');
          stopPolling();
          onSuccess?.();
        } else if (result.status === 'failed') {
          setError(result.message || 'Payment failed.');
          setPaymentData(null);
          stopPolling();
        } else {
          setVerifyStatus(result.status || 'waiting');
        }
      } catch (err) {
        // Silently retry on network errors
        console.error('Auto-verify poll error:', err);
      }
    }, 15000);
  };

  const stopPolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  const handlePayment = async () => {
    const amountNum = parseFloat(amount);

    if (isNaN(amountNum) || amountNum < 1) {
      setError('Minimum amount is $1');
      return;
    }

    if (amountNum > 1000) {
      setError('Maximum amount is $1000');
      return;
    }

    setLoading(true);
    setError('');
    setPaymentConfirmed(false);
    setVerifyStatus(null);

    try {
      const result = await api.payment.createInvoice(amountNum, currency);
      console.log('Payment API response:', result);
      setPaymentData(result);
      setTimeLeft(1260);
    } catch (err: any) {
      console.error('Payment error:', err);
      setError(err.message || 'Failed to create payment');
    } finally {
      setLoading(false);
    }
  };

  const handleManualVerify = async () => {
    if (!paymentData?.transaction_id) return;
    setLoading(true);
    setError('');
    try {
      const result = await api.payment.verifyPayment(paymentData.transaction_id);
      if (result.status === 'completed') {
        setPaymentConfirmed(true);
        setVerifyStatus('confirmed');
        stopPolling();
        onSuccess?.();
      } else if (result.status === 'failed') {
        setError(result.message || 'Payment failed.');
        setPaymentData(null);
        stopPolling();
      } else {
        setError(result.message || 'Still waiting for confirmation...');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to verify payment.');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleClose = () => {
    if (paymentConfirmed) {
      // Reset everything on close after confirmation
      setPaymentData(null);
      setPaymentConfirmed(false);
      setVerifyStatus(null);
      setTimeLeft(1260);
    } else if (paymentData) {
      // Just go back to form
      setPaymentData(null);
      setTimeLeft(1260);
      stopPolling();
      return;
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-black border border-white/20 rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">
            {paymentConfirmed ? 'Payment Confirmed!' : paymentData ? 'Payment Details' : 'Add Funds with Crypto'}
          </h2>
          <button
            onClick={handleClose}
            className="text-white/60 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded text-red-500 text-sm">
            {error}
          </div>
        )}

        {/* === CONFIRMED STATE === */}
        {paymentConfirmed ? (
          <div className="text-center space-y-6 py-8">
            <div className="w-20 h-20 bg-green-500/10 border-2 border-green-500/40 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-10 h-10 text-green-400" />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-green-400 mb-2">Payment Confirmed!</h3>
              <p className="text-white/60">
                Your balance has been updated. You can now use your funds to book slots.
              </p>
            </div>
            <button
              onClick={() => {
                setPaymentData(null);
                setPaymentConfirmed(false);
                setVerifyStatus(null);
                setTimeLeft(1260);
                onClose();
              }}
              className="w-full bg-white text-black py-3 rounded font-medium hover:bg-white/90 transition-colors"
            >
              Done
            </button>
          </div>
        ) : !paymentData ? (
          /* === CREATE PAYMENT FORM === */
          <>
            {/* Amount Input */}
            <div className="mb-4">
              <label className="block text-white/60 text-sm mb-2">Amount (USD)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/60">$</span>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  min="1"
                  max="1000"
                  step="1"
                  className="w-full bg-white/5 border border-white/20 rounded px-4 pl-8 py-3 text-white focus:outline-none focus:border-white/40"
                  placeholder="10.00"
                />
              </div>
              <p className="text-white/40 text-xs mt-1">Min: $1 | Max: $1000</p>
            </div>

            {/* Currency Selection */}
            <div className="mb-6">
              <label className="block text-white/60 text-sm mb-2">Pay with</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full bg-white/5 border border-white/20 rounded px-4 py-3 text-white focus:outline-none focus:border-white/40"
              >
                {currencies.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* Info */}
            <div className="mb-6 p-4 bg-white/5 rounded border border-white/10">
              <p className="text-white/60 text-sm">
                ✓ Secure cryptocurrency payment<br />
                ✓ Auto-verified — balance updates automatically<br />
                ✓ Supported: Bitcoin (BTC), Litecoin (LTC), Ethereum (ETH)
              </p>
            </div>

            {/* Action Button */}
            <button
              onClick={handlePayment}
              disabled={loading}
              className="w-full bg-white text-black py-3 rounded font-medium hover:bg-white/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating Payment...
                </>
              ) : (
                `Pay $${amount} with ${currency.toUpperCase()}`
              )}
            </button>
          </>
        ) : (
          /* === PAYMENT DETAILS VIEW === */
          <div className="space-y-4">
            {/* Timer */}
            <div className="text-center p-3 bg-yellow-500/10 border border-yellow-500/30 rounded">
              <div className="text-yellow-400 text-sm font-medium">Payment expires in</div>
              <div className="text-2xl font-bold text-yellow-400">{formatTime(timeLeft)}</div>
            </div>

            {/* Auto-verify status indicator */}
            <div className="flex items-center gap-2 p-2 bg-white/5 rounded border border-white/10">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              <span className="text-white/60 text-xs">
                Auto-verifying every 15s{verifyStatus ? ` • Status: ${verifyStatus}` : ''}
              </span>
            </div>



            {/* Payment Address */}
            {paymentData.pay_address ? (
              <div>
                <label className="block text-white/60 text-sm mb-2">Payment Address</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={paymentData.pay_address}
                    readOnly
                    className="flex-1 bg-white/5 border border-white/20 rounded px-4 py-3 text-white font-mono text-xs"
                  />
                  <button
                    onClick={() => copyToClipboard(paymentData.pay_address, 'address')}
                    className="px-4 py-3 bg-white/10 border border-white/20 rounded text-white hover:bg-white/20 transition-colors flex items-center gap-1"
                  >
                    {copiedField === 'address' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedField === 'address' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-white/60 text-sm mb-2">Payment Address</label>
                <div className="flex items-center gap-2 bg-white/5 border border-white/20 rounded px-4 py-3">
                  <Loader2 className="w-4 h-4 animate-spin text-white/40" />
                  <span className="text-white/40 text-sm">Generating address...</span>
                </div>
              </div>
            )}

            {/* Amount to Pay */}
            {paymentData.pay_amount && paymentData.currency ? (
              <div>
                <label className="block text-white/60 text-sm mb-2">Amount to Pay</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={`${paymentData.pay_amount} ${paymentData.currency.toUpperCase()}`}
                    readOnly
                    className="flex-1 bg-white/5 border border-white/20 rounded px-4 py-3 text-white font-mono text-sm"
                  />
                  <button
                    onClick={() => copyToClipboard(String(paymentData.pay_amount), 'amount')}
                    className="px-4 py-3 bg-white/10 border border-white/20 rounded text-white hover:bg-white/20 transition-colors flex items-center gap-1"
                  >
                    {copiedField === 'amount' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedField === 'amount' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-white/60 text-sm mb-2">Amount to Pay</label>
                <div className="flex items-center gap-2 bg-white/5 border border-white/20 rounded px-4 py-3">
                  <Loader2 className="w-4 h-4 animate-spin text-white/40" />
                  <span className="text-white/40 text-sm">Calculating amount...</span>
                </div>
              </div>
            )}

            {/* Transaction ID */}
            <div className="p-3 bg-white/5 rounded border border-white/10">
              <div className="text-white/60 text-sm">Transaction ID</div>
              <div className="text-white font-mono text-xs break-all">{paymentData.transaction_id}</div>
            </div>

            {/* Instructions */}
            <div className="p-4 bg-white/5 rounded border border-white/10">
              <p className="text-white/60 text-sm">
                {paymentData.pay_amount && paymentData.currency ? (
                  <>
                    Send exactly <strong className="text-white">{paymentData.pay_amount} {paymentData.currency.toUpperCase()}</strong> to the address above.<br />
                    Your balance will update automatically once confirmed.
                  </>
                ) : (
                  <>
                    Payment is being prepared...<br />
                    Details will appear shortly.
                  </>
                )}
              </p>
            </div>

                      </div>
        )}

        <p className="text-white/40 text-xs text-center mt-4">
          Powered by NOWPayments
        </p>
      </div>
    </div>
  );
}

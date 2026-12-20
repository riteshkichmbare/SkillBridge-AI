import { api } from './api';

const CHECKOUT = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

/** Razorpay's checkout script, loaded once, only when someone pays. */
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  loading ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT;
    script.onload = resolve;
    script.onerror = () => { loading = null; reject(new Error('The payment window could not load. Check your internet and try again.')); };
    document.head.appendChild(script);
  });
  return loading;
}

// Plans, payments, and the daily AI limits of a job seeker.
export const paymentModel = {
  /** { enabled, plans, payments, usage }. */
  load: () => api.getPayments(),

  /**
   * Pays for a plan: the server makes the order and its price, Razorpay takes the money, and the server checks
   * Razorpay's signature before switching anything on. Resolves with the payment, or null if the window was closed.
   */
  async pay(plan, user, postId = null) {
    const order = await api.createOrder(plan, postId);
    // The demo (mock mode) has no Razorpay.
    if (order.key_id === 'mock') return (await api.verifyPayment({ razorpay_order_id: order.order_id })).payment;
    await loadCheckout();
    const result = await new Promise((resolve, reject) => {
      const checkout = new window.Razorpay({
        key: order.key_id,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: 'SkillSetu',
        description: order.title,
        prefill: { email: user.email, name: user.name && !user.name.includes('@') ? user.name : '' },
        theme: { color: '#1f4fbf' },
        handler: resolve,
        modal: { ondismiss: () => resolve(null) },
      });
      checkout.on('payment.failed', ({ error }) => reject(new Error(error?.description || 'The payment failed. No money was taken.')));
      checkout.open();
    });
    if (!result) return null;
    return (await api.verifyPayment(result)).payment;
  },

  /** "₹99". */
  rupees: amount => `₹${Number(amount).toLocaleString('en-IN')}`,
};

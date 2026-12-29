// Payment processing is GT Payments' service. Their site is the only place
// rates and machines are listed in full, so ours can't go stale.
const from = '?utm_source=thelinovagroup.com&utm_medium=referral';
export const gtPayments = {
  name: 'GT Payments',
  url: `https://www.gtpayments.ca/${from}`,
  pricing: `https://www.gtpayments.ca/pricing.html${from}`,
  clover: `https://www.gtpayments.ca/clover.html${from}`,
  square: `https://www.gtpayments.ca/square.html${from}`,
};

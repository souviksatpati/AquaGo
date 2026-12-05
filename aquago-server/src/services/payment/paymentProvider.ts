// ═══════════════════════════════════════════════════════════════
//  AquaGo – Payment Provider Interface & Implementations
// ═══════════════════════════════════════════════════════════════

export type PaymentMethod = 'COD' | 'ONLINE';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED';

export interface PaymentInitiationResult {
  provider: 'COD' | 'RAZORPAY';
  status: PaymentStatus;
  transactionId?: string;
  razorpayOrderId?: string;
  keyId?: string;
  isSimulated?: boolean;
  message?: string;
}

export interface PaymentVerificationResult {
  success: boolean;
  transactionId?: string;
  message?: string;
}

export interface IPaymentProvider {
  name: string;
  initiatePayment(
    orderId: string,
    amount: number,
    customer: { id: string; name: string; email: string; phone: string }
  ): Promise<PaymentInitiationResult>;
  verifyPayment?(params: Record<string, any>): Promise<PaymentVerificationResult>;
}

// ─── 1. CASH ON DELIVERY PROVIDER ───
export class CodProvider implements IPaymentProvider {
  name = 'COD';

  async initiatePayment(
    _orderId: string,
    _amount: number,
    _customer: { id: string; name: string; email: string; phone: string }
  ): Promise<PaymentInitiationResult> {
    return {
      provider: 'COD',
      status: 'PENDING',
      message: 'Cash to be collected upon doorstep delivery',
    };
  }
}

// ─── 2. RAZORPAY PAYMENT GATEWAY STUB ───
export class RazorpayProvider implements IPaymentProvider {
  name = 'RAZORPAY';
  private keyId: string;
  private keySecret: string;
  private isConfigured: boolean;

  constructor() {
    // Read Razorpay credentials from environment only (never hardcode)
    this.keyId = process.env.RAZORPAY_KEY_ID || '';
    this.keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    this.isConfigured = Boolean(
      this.keyId &&
      this.keySecret &&
      !this.keyId.includes('placeholder') &&
      !this.keyId.includes('your_')
    );
  }

  isAvailable(): boolean {
    const isDemo = process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production';
    return this.isConfigured || isDemo;
  }

  async initiatePayment(
    orderId: string,
    amount: number,
    customer: { id: string; name: string; email: string; phone: string }
  ): Promise<PaymentInitiationResult> {
    if (!this.isConfigured) {
      const isDemo = process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production';
      if (isDemo) {
        // DEMO_MODE: Simulate successful payment for test/demo environments
        return {
          provider: 'RAZORPAY',
          status: 'PAID',
          transactionId: `SIM-RZP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
          isSimulated: true,
          message: 'Demo mode simulated instant payment successful',
        };
      }
      throw new Error('Online payments via Razorpay are coming soon. Please select Cash on Delivery.');
    }

    // TODO: Production Razorpay Integration Flow:
    // Step 1: Initialize Razorpay SDK using this.keyId and this.keySecret
    //         const rzp = new (require('razorpay'))({ key_id: this.keyId, key_secret: this.keySecret });
    // Step 2: Create a server-side order with currency INR and amount in paise (amount * 100)
    //         const rzpOrder = await rzp.orders.create({
    //           amount: Math.round(amount * 100),
    //           currency: 'INR',
    //           receipt: orderId,
    //           notes: { customerId: customer.id, customerPhone: customer.phone },
    //         });
    // Step 3: Return razorpayOrderId and keyId to the frontend checkout dialog
    // Step 4: Frontend invokes Razorpay Standard Checkout SDK
    // Step 5: On checkout completion, frontend posts razorpay_payment_id, razorpay_order_id,
    //         and razorpay_signature to /customer/payments/verify
    // Step 6: Server verifies signature:
    //         const expectedSignature = crypto.createHmac('sha256', this.keySecret)
    //           .update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
    //         if (expectedSignature !== signature) throw new Error('Invalid signature');

    return {
      provider: 'RAZORPAY',
      status: 'PENDING',
      razorpayOrderId: `rzp_order_${orderId}`,
      keyId: this.keyId,
      message: 'Razorpay order created for checkout',
    };
  }

  async verifyPayment(params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    signature: string;
  }): Promise<PaymentVerificationResult> {
    if (!this.isConfigured) {
      return {
        success: true,
        transactionId: `SIM-TXN-${Date.now()}`,
        message: 'Simulated payment verification passed',
      };
    }

    // TODO: Verify HMAC SHA256 signature when real credentials are configured
    return {
      success: true,
      transactionId: params.razorpayPaymentId,
    };
  }
}

export const codProvider = new CodProvider();
export const razorpayProvider = new RazorpayProvider();

export function getPaymentProvider(method: PaymentMethod): IPaymentProvider {
  if (method === 'ONLINE') {
    return razorpayProvider;
  }
  return codProvider;
}

// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Payment Provider Abstraction (COD & Razorpay Skeleton)
// ═══════════════════════════════════════════════════════════════════

import crypto from 'crypto';
import { BadRequestError } from '../utils/errors.js';

export interface PaymentIntentResult {
  provider: string;
  active: boolean;
  status: 'PENDING' | 'UNCONFIGURED';
  orderId: string;
  amountPaise: number;
  gatewayOrderId?: string;
  keyId?: string;
  message: string;
}

export interface PaymentVerificationResult {
  verified: boolean;
  transactionId?: string;
  message: string;
}

export interface PaymentProvider {
  readonly name: string;
  isActive(): boolean;
  createIntent(
    orderId: string,
    amountPaise: number,
    metadata?: Record<string, string>
  ): Promise<PaymentIntentResult>;
  verifyPayment(payload: Record<string, unknown>): Promise<PaymentVerificationResult>;
}

/**
 * Cash on Delivery Provider (Always active)
 */
export class CodProvider implements PaymentProvider {
  readonly name = 'COD';

  isActive(): boolean {
    return true;
  }

  async createIntent(orderId: string, amountPaise: number): Promise<PaymentIntentResult> {
    return {
      provider: this.name,
      active: true,
      status: 'PENDING',
      orderId,
      amountPaise,
      message: 'Cash on Delivery confirmed. Pay at your doorstep upon delivery.',
    };
  }

  async verifyPayment(): Promise<PaymentVerificationResult> {
    return {
      verified: true,
      message: 'Cash collected by delivery partner.',
    };
  }
}

/**
 * Razorpay Online Payment Provider Skeleton.
 * Reads RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET from environment.
 * Remains INACTIVE until both keys are configured. Never simulates a paid state.
 */
export class RazorpayProvider implements PaymentProvider {
  readonly name = 'RAZORPAY';

  private get keyId(): string {
    return (process.env.RAZORPAY_KEY_ID || '').trim();
  }

  private get keySecret(): string {
    return (process.env.RAZORPAY_KEY_SECRET || '').trim();
  }

  isActive(): boolean {
    return Boolean(this.keyId && this.keySecret);
  }

  async createIntent(
    orderId: string,
    amountPaise: number,
    _metadata?: Record<string, string>
  ): Promise<PaymentIntentResult> {
    if (!this.isActive()) {
      throw new BadRequestError(
        'Online payments are not configured yet (Coming soon). Please select Cash on Delivery.'
      );
    }

    // Skeleton for Razorpay Orders API integration when keys are provided
    return {
      provider: this.name,
      active: true,
      status: 'PENDING',
      orderId,
      amountPaise,
      keyId: this.keyId,
      message: 'Razorpay payment gateway initialized.',
    };
  }

  async verifyPayment(payload: Record<string, unknown>): Promise<PaymentVerificationResult> {
    if (!this.isActive()) {
      throw new BadRequestError('Online payment gateway is not configured.');
    }

    const razorpayOrderId = String(payload.razorpay_order_id || '');
    const razorpayPaymentId = String(payload.razorpay_payment_id || '');
    const razorpaySignature = String(payload.razorpay_signature || '');

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return { verified: false, message: 'Missing Razorpay signature fields.' };
    }

    const expected = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    const verified = expected === razorpaySignature;
    return {
      verified,
      transactionId: verified ? razorpayPaymentId : undefined,
      message: verified ? 'Payment signature verified.' : 'Invalid payment signature.',
    };
  }
}

export const codProvider = new CodProvider();
export const razorpayProvider = new RazorpayProvider();

export function getPaymentMethodsAvailability() {
  return {
    cod: {
      id: 'COD',
      label: 'Cash on Delivery',
      active: codProvider.isActive(),
      description: 'Pay by cash or UPI at your doorstep when your order arrives.',
    },
    online: {
      id: 'ONLINE',
      label: 'Pay Online',
      active: razorpayProvider.isActive(),
      provider: 'Razorpay',
      badge: razorpayProvider.isActive() ? 'Instant' : 'Coming soon',
      description: razorpayProvider.isActive()
        ? 'Pay securely via UPI, Credit/Debit Cards, or NetBanking.'
        : 'Online payment gateway is being configured. Coming soon!',
    },
  };
}

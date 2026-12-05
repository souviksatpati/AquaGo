// ═══════════════════════════════════════════
//  AquaGo – Order Lifecycle Event Emitter
// ═══════════════════════════════════════════

import { EventEmitter } from 'events';
import type { Order } from '../types/index.js';

export interface OrderEventPayload {
  order: Order;
  actor: string;
  timestamp: string;
}

class OrderEventEmitter extends EventEmitter {
  emitOutForDelivery(order: Order, actor: string = 'Delivery Partner') {
    this.emit('order:out_for_delivery', {
      order,
      actor,
      timestamp: new Date().toISOString(),
    });
  }

  emitDelivered(order: Order, actor: string = 'Delivery Partner') {
    this.emit('order:delivered', {
      order,
      actor,
      timestamp: new Date().toISOString(),
    });
  }
}

export const orderEvents = new OrderEventEmitter();

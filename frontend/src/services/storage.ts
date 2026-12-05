// ═══════════════════════════════════════════
//  AquaGo – localStorage Service
// ═══════════════════════════════════════════

import type { Order, Bill, Subscription } from '../types';
import { sampleBills } from '../data/sampleBills';

const KEYS = {
  orders: 'ago_orders',
  bills: 'ago_bills',
  subs: 'ago_subs',
  orderCounter: 'ago_order_counter',
  theme: 'ago_theme',
  payBill: 'ago_pay_bill',
} as const;

// ─── Order Counter ───
export function getOrderCounter(): number {
  return parseInt(localStorage.getItem(KEYS.orderCounter) || '1', 10);
}

export function incrementOrderCounter(): void {
  const current = getOrderCounter();
  localStorage.setItem(KEYS.orderCounter, String(current + 1));
}

export function generateOrderId(): string {
  const counter = getOrderCounter();
  const id = `AGO-2026-${String(counter).padStart(3, '0')}`;
  incrementOrderCounter();
  return id;
}

// ─── Orders ───
export function getOrders(): Order[] {
  return JSON.parse(localStorage.getItem(KEYS.orders) || '[]') as Order[];
}

export function saveOrder(order: Order): void {
  const orders = getOrders();
  orders.unshift(order);
  localStorage.setItem(KEYS.orders, JSON.stringify(orders));
}

export function findOrder(orderId: string): Order | undefined {
  const orders = getOrders();
  return orders.find((o) => o.id.toLowerCase() === orderId.toLowerCase());
}

// ─── Bills ───
export function loadBills(): Bill[] {
  const stored: Bill[] = JSON.parse(localStorage.getItem(KEYS.bills) || '[]');
  const all = [...sampleBills];
  stored.forEach((b) => {
    if (!all.find((x) => x.id === b.id)) {
      all.push(b);
    }
  });
  localStorage.setItem(KEYS.bills, JSON.stringify(all));
  return all;
}

export function addBill(bill: Omit<Bill, 'date'>): void {
  const bills = loadBills();
  if (!bills.find((b) => b.id === bill.id)) {
    const newBill: Bill = {
      ...bill,
      date: new Date().toISOString().split('T')[0],
    };
    bills.unshift(newBill);
    localStorage.setItem(KEYS.bills, JSON.stringify(bills));
  }
}

export function markBillPaid(billId: string): void {
  const bills = loadBills();
  const bill = bills.find((b) => b.id === billId);
  if (bill) {
    bill.status = 'paid';
    localStorage.setItem(KEYS.bills, JSON.stringify(bills));
  }
}

export function markLatestBillPaid(): void {
  const bills = loadBills();
  const pending = bills.find((b) => b.status === 'pending');
  if (pending) {
    pending.status = 'paid';
    localStorage.setItem(KEYS.bills, JSON.stringify(bills));
  }
}

export function getBillStats(bills: Bill[]): {
  total: number;
  pending: number;
  paid: number;
  due: number;
} {
  const total = bills.length;
  const pending = bills.filter((b) => b.status !== 'paid').length;
  const paid = bills.filter((b) => b.status === 'paid').length;
  const due = bills.filter((b) => b.status !== 'paid').reduce((a, b) => a + b.amount, 0);
  return { total, pending, paid, due };
}

// ─── Subscriptions ───
export function getSubscriptions(): Subscription[] {
  return JSON.parse(localStorage.getItem(KEYS.subs) || '[]') as Subscription[];
}

export function saveSubscription(sub: Subscription): void {
  const subs = getSubscriptions();
  subs.push(sub);
  localStorage.setItem(KEYS.subs, JSON.stringify(subs));
}

// ─── Theme ───
export function getSavedTheme(): 'light' | 'dark' {
  return (localStorage.getItem(KEYS.theme) as 'light' | 'dark') || 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  localStorage.setItem(KEYS.theme, theme);
}

// ─── Pay Bill Queue ───
export function getQueuedPayBill(): string | null {
  return sessionStorage.getItem(KEYS.payBill);
}

export function setQueuedPayBill(billId: string): void {
  sessionStorage.setItem(KEYS.payBill, billId);
}

export function clearQueuedPayBill(): void {
  sessionStorage.removeItem(KEYS.payBill);
}

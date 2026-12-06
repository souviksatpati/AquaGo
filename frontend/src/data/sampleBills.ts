import type { Bill } from '../types';

export const sampleBills: Bill[] = [
  { id: 'AGO-2026-001', date: '2026-05-01', desc: '2× 20L Water Jar', amount: 120, status: 'paid' },
  { id: 'AGO-2026-002', date: '2026-05-03', desc: '3× 20L Water Jar', amount: 180, status: 'pending' },
  { id: 'AGO-2026-003', date: '2026-04-28', desc: 'Subscription: Daily Premium 20L', amount: 2700, status: 'overdue' },
  { id: 'AGO-2026-004', date: '2026-05-07', desc: '1× 20L Water Jar', amount: 60, status: 'paid' },
  { id: 'AGO-2026-005', date: '2026-05-08', desc: '4× 10L Water Jar', amount: 140, status: 'pending' },
  { id: 'AGO-2026-006', date: '2026-04-20', desc: 'Subscription: Weekly Family 20L', amount: 600, status: 'overdue' },
];

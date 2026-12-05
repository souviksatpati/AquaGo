import type { ServiceItem, HowItWorksStep, DeliverySlot, UpiApp } from '../types';

export const services: ServiceItem[] = [
  { icon: '⚡', title: 'Express Delivery', description: 'Order before noon — get water by evening. Same-day guaranteed.' },
  { icon: '🔬', title: 'Lab Tested Pure', description: 'Every batch tested for 100+ parameters. BIS certified quality.' },
  { icon: '♻️', title: 'Eco Jars', description: 'Reusable BPA-free jars. We collect empties on next delivery.' },
  { icon: '📱', title: 'Live Tracking', description: 'Track your delivery in real-time. Know exactly when it arrives.' },
  { icon: '💳', title: 'Easy Payments', description: 'UPI, cards, cash on delivery. Pay your way.' },
  { icon: '🔔', title: 'Auto Subscribe', description: 'Set it, forget it. Never run out of water again.' },
];

export const howItWorksSteps: HowItWorksStep[] = [
  { number: '01', icon: '📋', title: 'Choose Your Jars', description: 'Pick size, quantity and delivery date.' },
  { number: '02', icon: '💰', title: 'Pay Securely', description: 'UPI, card or cash on delivery.' },
  { number: '03', icon: '🚚', title: 'Get Delivered', description: 'Fresh water at your doorstep within 2 hours.' },
];

export const deliverySlots: DeliverySlot[] = [
  { label: '7:00 AM – 10:00 AM', value: '7:00 AM – 10:00 AM' },
  { label: '10:00 AM – 1:00 PM', value: '10:00 AM – 1:00 PM' },
  { label: '1:00 PM – 4:00 PM', value: '1:00 PM – 4:00 PM' },
  { label: '4:00 PM – 7:00 PM', value: '4:00 PM – 7:00 PM' },
  { label: '7:00 PM – 9:00 PM', value: '7:00 PM – 9:00 PM' },
];

export const upiApps: UpiApp[] = [
  { name: 'PhonePe', emoji: '🟢', color: 'green' },
  { name: 'GPay', emoji: '🔵', color: 'blue' },
  { name: 'Paytm', emoji: '🟣', color: 'purple' },
  { name: 'BHIM', emoji: '🟠', color: 'orange' },
];

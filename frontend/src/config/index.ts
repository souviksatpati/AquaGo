// ═══════════════════════════════════════════
//  AquaGo – Configuration
// ═══════════════════════════════════════════

export const APP_CONFIG = {
  appName: 'AquaGo',
  tagline: 'Pure Water. Healthy Life.',
  supportEmail: 'hello@aquago.in',
  supportPhone: '+91 1234567890',
  address: 'Sarenga, Bankura, West Bengal – 722150',
  workingHours: '6:00 AM – 10:00 PM (All Days)',
  upiId: 'aquago@upi',
  social: {
    twitter: 'https://x.com/aquago_in',
    instagram: 'https://instagram.com/aquago.in',
    facebook: 'https://facebook.com/aquago.in',
  },
};

export interface ServiceProduct {
  id: string;
  name: string;
  price: number;
  unit: string;
  description: string;
  badge?: string;
  icon: string;
}

export const SERVICE_PRODUCTS: ServiceProduct[] = [
  {
    id: 'prod-20l',
    name: '20L Jar',
    price: 60,
    unit: 'jar',
    description: 'Certified 10-stage RO+UV mineral water in a sealed food-grade jar.',
    badge: 'Most Popular',
    icon: '🫙',
  },
  {
    id: 'prod-cold',
    name: 'Cold Water Jar',
    price: 80,
    unit: 'jar',
    description: 'Chilled refreshing pure water jar, delivered cold for instant hydration.',
    badge: 'Chilled Express',
    icon: '❄️',
  },
];

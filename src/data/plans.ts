import type { SubscriptionPlan } from '../types';

export const plans20L: { daily: SubscriptionPlan[]; weekly: SubscriptionPlan[] } = {
  daily: [
    {
      name: 'Daily Basic 20L',
      tag: 'Basic',
      price: 1500,
      period: '/mo',
      description: '1 jar/day • 20L',
      features: [
        { text: '30 jars per month', included: true },
        { text: 'Free collection of empties', included: true },
        { text: 'Flexible pause/resume', included: true },
        { text: 'Priority delivery', included: false },
      ],
      isPopular: false,
      buttonVariant: 'outline',
    },
    {
      name: 'Daily Premium 20L',
      tag: 'Most Popular 🔥',
      price: 2700,
      period: '/mo',
      description: '2 jars/day • 20L',
      features: [
        { text: '60 jars per month', included: true },
        { text: 'Free collection of empties', included: true },
        { text: 'Priority morning delivery', included: true },
        { text: '10% discount applied', included: true },
      ],
      isPopular: true,
      buttonVariant: 'primary',
    },
    {
      name: 'Office 20L',
      tag: 'Office',
      price: 5000,
      period: '/mo',
      description: '5 jars/day • 20L',
      features: [
        { text: '150 jars per month', included: true },
        { text: 'Dedicated account manager', included: true },
        { text: 'Priority express delivery', included: true },
        { text: '15% bulk discount', included: true },
      ],
      isPopular: false,
      buttonVariant: 'outline',
    },
  ],
  weekly: [
    {
      name: 'Weekly Starter 20L',
      tag: 'Starter',
      price: 350,
      period: '/wk',
      description: '1 jar/week • 20L',
      features: [
        { text: '4 jars/month', included: true },
        { text: 'Choose delivery day', included: true },
        { text: 'Free first delivery', included: true },
      ],
      isPopular: false,
      buttonVariant: 'outline',
    },
    {
      name: 'Weekly Family 20L',
      tag: 'Family',
      price: 600,
      period: '/wk',
      description: '2 jars/week • 20L',
      features: [
        { text: '8 jars/month', included: true },
        { text: 'Weekend delivery option', included: true },
        { text: 'Free first delivery', included: true },
      ],
      isPopular: false,
      buttonVariant: 'outline',
    },
  ],
};

export const plans10L: SubscriptionPlan[] = [
  {
    name: 'Daily Solo 10L',
    tag: 'Solo',
    price: 900,
    period: '/mo',
    description: '1 jar/day • 10L',
    features: [
      { text: '30 jars per month', included: true },
      { text: 'Free collection', included: true },
    ],
    isPopular: false,
    buttonVariant: 'outline',
  },
  {
    name: 'Daily Duo 10L',
    tag: 'Best Value 🔥',
    price: 1600,
    period: '/mo',
    description: '2 jars/day • 10L',
    features: [
      { text: '60 jars per month', included: true },
      { text: 'Priority delivery', included: true },
      { text: '8% discount', included: true },
    ],
    isPopular: true,
    buttonVariant: 'primary',
  },
];

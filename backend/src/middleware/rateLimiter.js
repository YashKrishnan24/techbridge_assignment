import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const skipWhenDisabled = () => env.disableRateLimit;

// Auth endpoints: 5 requests per 15 minutes
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipWhenDisabled,
  message: {
    error: 'Too many authentication attempts. Please try again after 15 minutes.',
    limit: 5,
    window: '15 minutes',
  },
});

// Transaction endpoints: 100 requests per hour
export const transactionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipWhenDisabled,
  message: {
    error: 'Transaction API rate limit exceeded (100 requests/hour). Please try again later.',
    limit: 100,
    window: '1 hour',
  },
});

// Analytics endpoints: 50 requests per hour
export const analyticsLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipWhenDisabled,
  message: {
    error: 'Analytics API rate limit exceeded (50 requests/hour). Please try again later.',
    limit: 50,
    window: '1 hour',
  },
});


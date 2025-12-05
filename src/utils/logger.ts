/**
 * Centralized Logging Utility
 * Uses Pino for structured logging with dev-friendly pretty printing
 */

import pino from 'pino';
import { config } from '@config';

const logLevel = config.logging.level;
const isDevelopment = config.env === 'development';

export const logger = pino({
  level: logLevel,
  transport: isDevelopment && config.logging.pretty
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss.l',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  formatters: {
    level: (label) => {
      return { level: label.toUpperCase() };
    },
  },
  base: {
    env: config.env,
    service: 'darkwave',
  },
});

// Helper for structured logging with context
export function logWithContext(
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  context?: Record<string, any>
) {
  const logFn = logger[level].bind(logger);
  if (context) {
    logFn(context, message);
  } else {
    logFn(message);
  }
}

export default logger;



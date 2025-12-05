/**
 * Cache Utility
 * Redis-based caching layer for API responses and computed values
 */

import { Redis } from 'ioredis';
import { config } from '@config';
import { logger } from './logger';

// Separate Redis instance for caching (different from queue Redis)
let cacheRedis: Redis | null = null;

function getCacheRedis(): Redis {
  if (!cacheRedis) {
    cacheRedis = new Redis({
      host: config.cache.redis.host,
      port: config.cache.redis.port,
      password: config.redis.password,
      db: config.cache.redis.db,
      keyPrefix: 'darkwave:cache:',
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) {
          logger.error('Cache Redis connection failed after 3 retries');
          return null;
        }
        return Math.min(times * 50, 2000);
      },
    });

    cacheRedis.on('error', (err) => {
      logger.error({ err }, 'Cache Redis error');
    });

    cacheRedis.on('connect', () => {
      if (config.env === 'development') {
        logger.debug('Cache Redis connected');
      }
    });
  }

  return cacheRedis;
}

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  tags?: string[]; // Cache tags for invalidation
}

/**
 * Get value from cache
 */
export async function getCache<T>(key: string): Promise<T | null> {
  if (!config.cache.enabled) {
    return null;
  }

  try {
    const redis = getCacheRedis();
    const value = await redis.get(key);
    if (!value) {
      return null;
    }

    const parsed = JSON.parse(value) as T;

    if (config.env === 'development') {
      logger.debug({ key }, 'Cache hit');
    }

    return parsed;
  } catch (error) {
    logger.error({ err: error, key }, 'Cache get failed');
    return null;
  }
}

/**
 * Set value in cache
 */
export async function setCache<T>(
  key: string,
  value: T,
  options: CacheOptions = {}
): Promise<void> {
  if (!config.cache.enabled) {
    return;
  }

  try {
    const redis = getCacheRedis();
    const { ttl = config.cache.defaultTTL, tags = [] } = options;

    // Store value
    if (ttl > 0) {
      await redis.setex(key, ttl, JSON.stringify(value));
    } else {
      await redis.set(key, JSON.stringify(value));
    }

    // Store tags for invalidation
    if (tags.length > 0) {
      for (const tag of tags) {
        await redis.sadd(`tag:${tag}`, key);
        await redis.expire(`tag:${tag}`, ttl || 86400);
      }
    }

    if (config.env === 'development') {
      logger.debug({ key, ttl, tags }, 'Cache set');
    }
  } catch (error) {
    logger.error({ err: error, key }, 'Cache set failed');
    // Don't throw - caching failures shouldn't break the app
  }
}

/**
 * Invalidate cache by key
 */
export async function invalidateCache(key: string): Promise<void> {
  if (!config.cache.enabled) {
    return;
  }

  try {
    const redis = getCacheRedis();
    await redis.del(key);

    if (config.env === 'development') {
      logger.debug({ key }, 'Cache invalidated');
    }
  } catch (error) {
    logger.error({ err: error, key }, 'Cache invalidation failed');
  }
}

/**
 * Invalidate cache by tag
 */
export async function invalidateCacheByTag(tag: string): Promise<void> {
  if (!config.cache.enabled) {
    return;
  }

  try {
    const redis = getCacheRedis();
    const keys = await redis.smembers(`tag:${tag}`);
    if (keys.length > 0) {
      await redis.del(...keys);
      await redis.del(`tag:${tag}`);
    }

    if (config.env === 'development') {
      logger.debug({ tag, keyCount: keys.length }, 'Cache tag invalidated');
    }
  } catch (error) {
    logger.error({ err: error, tag }, 'Cache tag invalidation failed');
  }
}

/**
 * Clear all cache (use with caution)
 */
export async function clearCache(): Promise<void> {
  if (!config.cache.enabled) {
    return;
  }

  try {
    const redis = getCacheRedis();
    const keys = await redis.keys('darkwave:cache:*');
    if (keys.length > 0) {
      await redis.del(...keys);
    }

    logger.warn({ keyCount: keys.length }, 'Cache cleared');
  } catch (error) {
    logger.error({ err: error }, 'Cache clear failed');
  }
}

/**
 * Close cache connection
 */
export async function closeCache(): Promise<void> {
  if (cacheRedis) {
    await cacheRedis.quit();
    cacheRedis = null;
    logger.info('Cache Redis connection closed');
  }
}


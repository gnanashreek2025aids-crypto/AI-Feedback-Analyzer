const { createClient } = require('redis');
const config = require('./env');

let redisClient = null;
let isRedisReady = false;

const ANALYTICS_CACHE_KEY = 'analytics:dashboard';
const AI_SUMMARY_CACHE_KEY = 'ai:summary';

const initRedis = async () => {
  if (config.nodeEnv === 'test' && process.env.ENABLE_REDIS_IN_TEST !== 'true') {
    return null;
  }

  if (!config.redisUrl) {
    if (config.nodeEnv !== 'test') {
      console.log('REDIS_URL not set; running without Redis cache.');
    }
    return null;
  }

  try {
    redisClient = createClient({
      url: config.redisUrl,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 3) {
            return false; // Stop retrying after 3 attempts so app remains responsive
          }
          return Math.min(retries * 200, 1000);
        },
      },
    });

    redisClient.on('ready', () => {
      isRedisReady = true;
      if (config.nodeEnv !== 'test') {
        console.log('Redis client connected and ready.');
      }
    });

    redisClient.on('error', (err) => {
      isRedisReady = false;
      if (config.nodeEnv !== 'test') {
        console.warn('Redis unavailable, falling back to MongoDB:', err.message);
      }
    });

    redisClient.on('end', () => {
      isRedisReady = false;
    });

    await redisClient.connect();
    return redisClient;
  } catch (err) {
    isRedisReady = false;
    if (config.nodeEnv !== 'test') {
      console.warn('Could not connect to Redis, continuing without cache:', err.message);
    }
    return null;
  }
};

const getCache = async (key) => {
  if (!redisClient || !isRedisReady) return null;
  try {
    const raw = await redisClient.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setCache = async (key, value, ttlSeconds = config.cacheTtlSeconds) => {
  if (!redisClient || !isRedisReady) return false;
  try {
    await redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
    return true;
  } catch {
    return false;
  }
};

const deleteCache = async (...keys) => {
  if (!redisClient || !isRedisReady || keys.length === 0) return false;
  try {
    await redisClient.del(keys);
    return true;
  } catch {
    return false;
  }
};

const invalidateFeedbackCaches = async () => {
  return deleteCache(ANALYTICS_CACHE_KEY, AI_SUMMARY_CACHE_KEY);
};

const closeRedis = async () => {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    isRedisReady = false;
  }
};

module.exports = {
  initRedis,
  getCache,
  setCache,
  deleteCache,
  invalidateFeedbackCaches,
  closeRedis,
  ANALYTICS_CACHE_KEY,
  AI_SUMMARY_CACHE_KEY,
};


const redisConfig = require('../config/redis');

describe('Redis Caching Utility', () => {
  test('Gracefully falls back (returns null / false) when Redis is not connected', async () => {
    const cached = await redisConfig.getCache(redisConfig.ANALYTICS_CACHE_KEY);
    const written = await redisConfig.setCache(redisConfig.ANALYTICS_CACHE_KEY, { ok: true }, 300);
    const invalidated = await redisConfig.invalidateFeedbackCaches();

    expect(cached).toBeNull();
    expect(written).toBe(false);
    expect(invalidated).toBe(false);
  });

  test('Exposes expected cache keys for dashboard analytics and AI summary', () => {
    expect(redisConfig.ANALYTICS_CACHE_KEY).toBe('analytics:dashboard');
    expect(redisConfig.AI_SUMMARY_CACHE_KEY).toBe('ai:summary');
  });
});


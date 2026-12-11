const { computeDashboardAnalytics } = require('../services/analyticsService');
const config = require('../config/env');
const {
  getCache,
  setCache,
  ANALYTICS_CACHE_KEY,
} = require('../config/redis');

const getAnalytics = async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === 'true';

    if (!forceRefresh) {
      const cached = await getCache(ANALYTICS_CACHE_KEY);
      if (cached) {
        return res.status(200).json({
          success: true,
          ...cached,
          cache: { hit: true, ttlSeconds: config.cacheTtlSeconds },
        });
      }
    }

    const data = await computeDashboardAnalytics();
    await setCache(ANALYTICS_CACHE_KEY, data, config.cacheTtlSeconds);

    return res.status(200).json({
      success: true,
      ...data,
      cache: { hit: false, ttlSeconds: config.cacheTtlSeconds },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getAnalytics,
};


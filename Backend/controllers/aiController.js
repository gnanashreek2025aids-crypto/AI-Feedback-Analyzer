const Feedback = require('../models/Feedback');
const aiService = require('../services/aiService');
const config = require('../config/env');
const {
  getCache,
  setCache,
  invalidateFeedbackCaches,
  AI_SUMMARY_CACHE_KEY,
} = require('../config/redis');

const analyzeFeedback = async (req, res, next) => {
  try {
    const { feedbackId, feedbackText, rating = 3, productName = '', category = '' } = req.body;

    if (feedbackId) {
      const feedback = await Feedback.findById(feedbackId).populate('productId', 'name category');
      if (!feedback) {
        return res.status(404).json({
          success: false,
          message: 'Feedback record not found.',
        });
      }

      const isOwner = feedback.userId.toString() === req.user._id.toString();
      const isAdmin = req.user.role === 'admin';
      if (!isOwner && !isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to re-analyze this feedback.',
        });
      }

      let result;
      try {
        result = await aiService.analyzeFeedbackText({
          feedbackText: feedback.feedbackText,
          rating: feedback.rating,
          productName: feedback.productId?.name || '',
          category: feedback.productId?.category || '',
        });
      } catch {
        result = { success: false, error: 'AI service is unavailable.' };
      }
if (!result || !result.success) {
    console.log('AI ANALYSIS FAILED:', result?.error || 'No result returned');

    feedback.analysisStatus = 'pending';
    await feedback.save();

    return res.status(503).json({
        success: false,
        message: result?.error || 'AI service is currently unavailable. Please retry later.',
        feedback,
    });
}
      feedback.sentiment = result.data.sentiment;
      feedback.mainIssue = result.data.mainIssue;
      feedback.keywords = result.data.keywords;
      feedback.aiSummary = result.data.aiSummary;
      feedback.analysisStatus = 'completed';
      await feedback.save();
      await invalidateFeedbackCaches();

      return res.status(200).json({
        success: true,
        message: 'Feedback analyzed successfully.',
        feedback,
      });
    }

    if (!feedbackText || !feedbackText.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Provide either feedbackId or feedbackText to analyze.',
      });
    }

    let result;
    try {
      result = await aiService.analyzeFeedbackText({
        feedbackText: feedbackText.trim(),
        rating: Number(rating) || 3,
        productName,
        category,
      });
    } catch {
      result = { success: false, error: 'AI service is unavailable.' };
    }

    if (!result || !result.success) {
      return res.status(503).json({
        success: false,
        message: result?.error || 'AI service is currently unavailable.',
      });
    }

    return res.status(200).json({
      success: true,
      analysis: result.data,
    });
  } catch (err) {
    return next(err);
  }
};

const getAiSummary = async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === 'true';

    if (!forceRefresh) {
      const cached = await getCache(AI_SUMMARY_CACHE_KEY);
      if (cached) {
        return res.status(200).json({
          success: true,
          ...cached,
          cache: { hit: true, ttlSeconds: config.cacheTtlSeconds },
        });
      }
    }

    const feedbackItems = await Feedback.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('productId', 'name category');

    const result = await aiService.generateInsightsSummary(feedbackItems);
    await setCache(AI_SUMMARY_CACHE_KEY, result, config.cacheTtlSeconds);

    return res.status(200).json({
      success: true,
      ...result,
      cache: { hit: false, ttlSeconds: config.cacheTtlSeconds },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  analyzeFeedback,
  getAiSummary,
};


const Feedback = require('../models/Feedback');
const Product = require('../models/Product');
const aiService = require('../services/aiService');
const { invalidateFeedbackCaches } = require('../config/redis');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const runAiClassificationSafe = async ({ feedbackText, rating, product }) => {
  try {
    const result = await aiService.analyzeFeedbackText({
      feedbackText,
      rating,
      productName: product?.name || '',
      category: product?.category || '',
    });

    if (result && result.success && result.data) {
      return {
        sentiment: result.data.sentiment,
        mainIssue: result.data.mainIssue || '',
        keywords: result.data.keywords || [],
        aiSummary: result.data.aiSummary || '',
        analysisStatus: 'completed',
      };
    }
  } catch {
    // AI failure is handled gracefully below by keeping pending status
  }

  return {
    sentiment: 'Pending',
    mainIssue: '',
    keywords: [],
    aiSummary: '',
    analysisStatus: 'pending',
  };
};

const getFeedbackList = async (req, res, next) => {
  try {
    const { search, productId, category, sentiment, page = 1, limit = 10 } = req.query;
    const query = {};

    if (sentiment && sentiment.trim()) {
      query.sentiment = sentiment.trim();
    }

    if (category && category.trim()) {
      const matchingProducts = await Product.find({ category: category.trim() }).select('_id');
      const categoryIds = matchingProducts.map((p) => p._id.toString());

      if (productId && productId.trim()) {
        if (!categoryIds.includes(productId.trim())) {
          return res.status(200).json({
            success: true,
            feedback: [],
            pagination: { total: 0, page: 1, pages: 1 },
          });
        }
        query.productId = productId.trim();
      } else {
        query.productId = { $in: categoryIds };
      }
    } else if (productId && productId.trim()) {
      query.productId = productId.trim();
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { feedbackText: regex },
        { mainIssue: regex },
        { aiSummary: regex },
        { keywords: regex },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [feedback, total] = await Promise.all([
      Feedback.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('productId', 'name category')
        .populate('userId', 'name email role'),
      Feedback.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      feedback,
      pagination: {
        total,
        page: pageNum,
        pages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const createFeedback = async (req, res, next) => {
  try {
    const { productId, feedbackText, rating } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Selected product does not exist.',
      });
    }

    const aiFields = await runAiClassificationSafe({
      feedbackText: feedbackText.trim(),
      rating: Number(rating),
      product,
    });

    const created = await Feedback.create({
      userId: req.user._id,
      productId: product._id,
      feedbackText: feedbackText.trim(),
      rating: Number(rating),
      ...aiFields,
    });

    await invalidateFeedbackCaches();

    const populated = await Feedback.findById(created._id)
      .populate('productId', 'name category')
      .populate('userId', 'name email role');

    return res.status(201).json({
      success: true,
      message:
        aiFields.analysisStatus === 'completed'
          ? 'Feedback submitted and analyzed by AI.'
          : 'Feedback saved with pending AI analysis.',
      feedback: populated,
    });
  } catch (err) {
    return next(err);
  }
};

const getFeedbackById = async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id)
      .populate('productId', 'name category')
      .populate('userId', 'name email role');

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: 'Feedback record not found.',
      });
    }

    return res.status(200).json({
      success: true,
      feedback,
    });
  } catch (err) {
    return next(err);
  }
};

const updateFeedback = async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id).populate('productId', 'name category');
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
        message: 'You are not authorized to edit this feedback.',
      });
    }

    const { feedbackText, rating } = req.body;
    let shouldReanalyze = false;

    if (feedbackText !== undefined && feedbackText.trim() !== feedback.feedbackText) {
      feedback.feedbackText = feedbackText.trim();
      shouldReanalyze = true;
    }

    if (rating !== undefined && Number(rating) !== feedback.rating) {
      feedback.rating = Number(rating);
      shouldReanalyze = true;
    }

    if (shouldReanalyze) {
      const aiFields = await runAiClassificationSafe({
        feedbackText: feedback.feedbackText,
        rating: feedback.rating,
        product: feedback.productId,
      });
      feedback.sentiment = aiFields.sentiment;
      feedback.mainIssue = aiFields.mainIssue;
      feedback.keywords = aiFields.keywords;
      feedback.aiSummary = aiFields.aiSummary;
      feedback.analysisStatus = aiFields.analysisStatus;
    }

    await feedback.save();
    await invalidateFeedbackCaches();

    const populated = await Feedback.findById(feedback._id)
      .populate('productId', 'name category')
      .populate('userId', 'name email role');

    return res.status(200).json({
      success: true,
      message: 'Feedback updated successfully.',
      feedback: populated,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteFeedback = async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id);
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
        message: 'You are not authorized to delete this feedback.',
      });
    }

    await feedback.deleteOne();
    await invalidateFeedbackCaches();

    return res.status(200).json({
      success: true,
      message: 'Feedback deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getFeedbackList,
  createFeedback,
  getFeedbackById,
  updateFeedback,
  deleteFeedback,
};


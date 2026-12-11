const Feedback = require('../models/Feedback');

const computeDashboardAnalytics = async () => {
  const [sentimentCounts, ratingStats, trendRows, issueRows, recentFeedback] = await Promise.all([
    Feedback.aggregate([
      {
        $group: {
          _id: '$sentiment',
          count: { $sum: 1 },
        },
      },
    ]),
    Feedback.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          averageRating: { $avg: '$rating' },
        },
      },
    ]),
    Feedback.aggregate([
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          total: { $sum: 1 },
          positive: {
            $sum: { $cond: [{ $eq: ['$sentiment', 'Positive'] }, 1, 0] },
          },
          negative: {
            $sum: { $cond: [{ $eq: ['$sentiment', 'Negative'] }, 1, 0] },
          },
          neutral: {
            $sum: { $cond: [{ $eq: ['$sentiment', 'Neutral'] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 30 },
    ]),
    Feedback.aggregate([
      {
        $match: {
          mainIssue: { $exists: true, $nin: ['', null] },
        },
      },
      {
        $group: {
          _id: '$mainIssue',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    Feedback.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('productId', 'name category')
      .populate('userId', 'name email'),
  ]);

  const countsMap = {
    Positive: 0,
    Negative: 0,
    Neutral: 0,
    Pending: 0,
  };

  for (const row of sentimentCounts) {
    if (Object.prototype.hasOwnProperty.call(countsMap, row._id)) {
      countsMap[row._id] = row.count;
    }
  }

  const totalFeedback = ratingStats[0]?.total || 0;
  const averageRating = ratingStats[0]?.averageRating
    ? Number(ratingStats[0].averageRating.toFixed(2))
    : 0;

  return {
    summary: {
      totalFeedback,
      positiveFeedback: countsMap.Positive,
      negativeFeedback: countsMap.Negative,
      neutralFeedback: countsMap.Neutral,
      pendingFeedback: countsMap.Pending,
      averageRating,
    },
    sentimentDistribution: [
      { name: 'Positive', value: countsMap.Positive },
      { name: 'Negative', value: countsMap.Negative },
      { name: 'Neutral', value: countsMap.Neutral },
      { name: 'Pending', value: countsMap.Pending },
    ],
    feedbackTrends: trendRows.map((row) => ({
      date: row._id,
      total: row.total,
      positive: row.positive,
      negative: row.negative,
      neutral: row.neutral,
    })),
    frequentlyReportedIssues: issueRows.map((row) => ({
      issue: row._id,
      count: row.count,
    })),
    recentFeedback,
  };
};

module.exports = {
  computeDashboardAnalytics,
};


const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
    },
    feedbackText: {
      type: String,
      required: [true, 'Feedback text is required'],
      trim: true,
      minlength: [5, 'Feedback must be at least 5 characters'],
      maxlength: [2000, 'Feedback cannot exceed 2000 characters'],
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
    sentiment: {
      type: String,
      enum: ['Positive', 'Negative', 'Neutral', 'Pending'],
      default: 'Pending',
    },
    mainIssue: {
      type: String,
      trim: true,
      default: '',
    },
    keywords: {
      type: [String],
      default: [],
    },
    aiSummary: {
      type: String,
      trim: true,
      default: '',
    },
    analysisStatus: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

feedbackSchema.index({ productId: 1, sentiment: 1, createdAt: -1 });
feedbackSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);


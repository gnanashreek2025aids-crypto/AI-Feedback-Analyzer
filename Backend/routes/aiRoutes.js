const express = require('express');
const { body } = require('express-validator');
const { analyzeFeedback, getAiSummary } = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/analyze',
  [
    body('feedbackId').optional().isMongoId().withMessage('Invalid feedbackId'),
    body('feedbackText')
      .optional()
      .trim()
      .isLength({ min: 5, max: 2000 })
      .withMessage('Feedback text must be between 5 and 2000 characters'),
    body('rating')
      .optional()
      .isInt({ min: 1, max: 5 })
      .withMessage('Rating must be between 1 and 5'),
  ],
  validateRequest,
  analyzeFeedback
);

router.get('/summary', getAiSummary);

module.exports = router;


const express = require('express');
const { body, param } = require('express-validator');
const {
  getFeedbackList,
  createFeedback,
  getFeedbackById,
  updateFeedback,
  deleteFeedback,
} = require('../controllers/feedbackController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getFeedbackList);

router.post(
  '/',
  [
    body('productId').isMongoId().withMessage('Valid productId is required'),
    body('feedbackText')
      .trim()
      .isLength({ min: 5, max: 2000 })
      .withMessage('Feedback text must be between 5 and 2000 characters'),
    body('rating')
      .isInt({ min: 1, max: 5 })
      .withMessage('Rating must be an integer between 1 and 5'),
  ],
  validateRequest,
  createFeedback
);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid feedback ID')],
  validateRequest,
  getFeedbackById
);

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid feedback ID'),
    body('feedbackText')
      .optional()
      .trim()
      .isLength({ min: 5, max: 2000 })
      .withMessage('Feedback text must be between 5 and 2000 characters'),
    body('rating')
      .optional()
      .isInt({ min: 1, max: 5 })
      .withMessage('Rating must be an integer between 1 and 5'),
  ],
  validateRequest,
  updateFeedback
);

router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid feedback ID')],
  validateRequest,
  deleteFeedback
);

module.exports = router;


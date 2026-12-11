const express = require('express');
const { body, param } = require('express-validator');
const {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getProducts);

router.post(
  '/',
  authorize('admin'),
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Product name must be 2 to 120 characters'),
    body('category')
      .trim()
      .isLength({ min: 2, max: 60 })
      .withMessage('Category must be 2 to 60 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Description cannot exceed 500 characters'),
  ],
  validateRequest,
  createProduct
);

router.put(
  '/:id',
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid product ID'),
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 120 })
      .withMessage('Product name must be 2 to 120 characters'),
    body('category')
      .optional()
      .trim()
      .isLength({ min: 2, max: 60 })
      .withMessage('Category must be 2 to 60 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Description cannot exceed 500 characters'),
  ],
  validateRequest,
  updateProduct
);

router.delete(
  '/:id',
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid product ID')],
  validateRequest,
  deleteProduct
);

module.exports = router;


const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateMe,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');

const cleanPhone = (val) => String(val || '').replace(/[\s\-()]/g, '');

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name is required (2-80 chars).'),
    body('email').trim().isEmail().withMessage('A valid email is required.').toLowerCase(),
    body('phone')
      .customSanitizer(cleanPhone)
      .matches(/^\+?\d{10,15}$/)
      .withMessage('A valid 10 to 15 digit phone number is required.'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.'),
    body('confirmPassword').optional().isString(),
    body('whatsappConsent').optional().isBoolean(),
  ],
  validate,
  register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('A valid email is required.').toLowerCase(),
    body('password').isString().notEmpty().withMessage('Password is required.'),
  ],
  validate,
  login
);

router.get('/me', protect, getMe);

router.patch(
  '/me',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters.'),
    body('phone')
      .optional()
      .customSanitizer(cleanPhone)
      .matches(/^\+?\d{10,15}$/)
      .withMessage('A valid 10 to 15 digit phone number is required.'),
    body('whatsappConsent').optional().isBoolean(),
  ],
  validate,
  updateMe
);

router.post(
  '/forgot-password',
  [body('email').trim().isEmail().withMessage('A valid email is required.').toLowerCase()],
  validate,
  forgotPassword
);

router.post(
  '/reset-password/:token',
  [
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.'),
    body('confirmPassword').optional().isString(),
  ],
  validate,
  resetPassword
);

module.exports = router;

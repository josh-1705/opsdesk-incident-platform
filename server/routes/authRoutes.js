
const express = require('express');
const { body } = require('express-validator');

const { register, login, getMe } = require('../controllers/authController');

const router = express.Router();

const validateRequest = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

const registerValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must contain 2–50 characters'),

  body('email')
    .trim()
    .isEmail()
    .withMessage('Enter a valid email address')
    .normalizeEmail(),

  body('password')
    .isString()
    .isLength({ min: 8 })
    .withMessage('Password must contain at least 8 characters'),

  body('role')
    .optional()
    .equals('Reporter')
    .withMessage('Public registration only allows the Reporter role'),
];

const loginValidation = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Enter a valid email address')
    .normalizeEmail(),

  body('password')
    .isString()
    .notEmpty()
    .withMessage('Password is required'),
];

router.post('/register', authLimiter, registerValidation, validateRequest, register);
router.post('/login', authLimiter, loginValidation, validateRequest, login);
router.get('/me', protect, getMe);

module.exports = router;


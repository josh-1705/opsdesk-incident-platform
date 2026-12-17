const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const validateRequest = require('../middleware/validateRequest');
const { listUsers, updateUserAccess } = require('../controllers/userController');

const router = express.Router();

const updateUserAccessValidation = [
  body('role')
    .optional()
    .isIn(['Admin', 'Engineer', 'Reporter'])
    .withMessage('Role must be Admin, Engineer, or Reporter'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),
];

router.use(protect);
router.get('/', listUsers);
router.patch(
  '/:id',
  authorize('Admin'),
  updateUserAccessValidation,
  validateRequest,
  updateUserAccess
);

module.exports = router;

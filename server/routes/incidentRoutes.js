const express = require('express');
const { body } = require('express-validator');

const {
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
  addComment,
  getIncidentStats,
} = require('../controllers/incidentController');

const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const validateRequest = require('../middleware/validateRequest');
const {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  INCIDENT_ENVIRONMENTS,
} = require('../utils/incidentConstants');

const router = express.Router();

const createIncidentValidation = [
  body('title')
    .trim()
    .isLength({ min: 5, max: 160 })
    .withMessage('Title must contain 5–160 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must contain 10–5000 characters'),
  body('category')
    .optional()
    .isIn(INCIDENT_CATEGORIES)
    .withMessage('Select a valid incident category'),
  body('severity')
    .optional()
    .isIn(INCIDENT_SEVERITIES)
    .withMessage('Select a valid severity level'),
  body('service')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Affected service must contain 2–80 characters'),
  body('environment')
    .optional()
    .isIn(INCIDENT_ENVIRONMENTS)
    .withMessage('Select a valid environment'),
  body('assignedTo')
    .optional({ nullable: true })
    .isString()
    .withMessage('Assigned engineer ID must be a string'),
];

const updateIncidentValidation = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 5, max: 160 })
    .withMessage('Title must contain 5–160 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must contain 10–5000 characters'),
  body('category')
    .optional()
    .isIn(INCIDENT_CATEGORIES)
    .withMessage('Select a valid incident category'),
  body('severity')
    .optional()
    .isIn(INCIDENT_SEVERITIES)
    .withMessage('Select a valid severity level'),
  body('status')
    .optional()
    .isIn(INCIDENT_STATUSES)
    .withMessage('Select a valid incident status'),
  body('service')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Affected service must contain 2–80 characters'),
  body('environment')
    .optional()
    .isIn(INCIDENT_ENVIRONMENTS)
    .withMessage('Select a valid environment'),
  body('rootCause')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Root cause cannot exceed 2000 characters'),
  body('resolutionSummary')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution summary cannot exceed 2000 characters'),
];

const commentValidation = [
  body('text')
    .isString()
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment must contain 1–2000 characters'),
];

router.use(protect);

router.get('/stats', getIncidentStats);
router.get('/', getIncidents);
router.get('/:id', getIncidentById);
router.post('/', createIncidentValidation, validateRequest, createIncident);
router.patch('/:id', updateIncidentValidation, validateRequest, updateIncident);
router.delete('/:id', authorize('Admin'), deleteIncident);
router.post('/:id/comments', commentValidation, validateRequest, addComment);

module.exports = router;

const { protectAdmin, requireAdministrator } = require('../middleware/authMiddleware');
const express = require('express');
const router = express.Router();
const { getTreatments, createTreatment } = require('../controllers/treatmentController');

router.get('/', getTreatments);
router.post('/', protectAdmin, requireAdministrator, createTreatment);

module.exports = router;

const express = require('express');
const router = express.Router();
const { adminLogin, getMe, adminLogout } = require('../controllers/adminController');
const { validateAdminLogin } = require('../middleware/validationMiddleware');
const { protectAdmin } = require('../middleware/authMiddleware');

router.post('/login', require('../middleware/clinicRateLimit')('admin-login',{ windowMs: 60000, limit: 10 }), validateAdminLogin, adminLogin);
router.get('/me', protectAdmin, getMe);
router.post('/logout', protectAdmin, adminLogout);

module.exports = router;

const { protectAdmin, requireAdministrator } = require('../middleware/authMiddleware');
const express = require('express');
const router = express.Router();
const {
    getClinics,
    updateClinic,
    getOffDays,
    addOffDay,
    deleteOffDay,
    getBlockedSlots,
    addBlockedSlot,
    deleteBlockedSlot,
    getSpecialSchedules,
    addSpecialSchedule
} = require('../controllers/clinicController');

router.get('/', getClinics);
router.patch('/:id', protectAdmin, requireAdministrator, updateClinic);

router.get('/off-days', getOffDays);
router.post('/off-days', protectAdmin, requireAdministrator, addOffDay);
router.delete('/off-days/:id', protectAdmin, requireAdministrator, deleteOffDay);

router.get('/blocked-slots', getBlockedSlots);
router.post('/blocked-slots', protectAdmin, requireAdministrator, addBlockedSlot);
router.delete('/blocked-slots/:id', protectAdmin, requireAdministrator, deleteBlockedSlot);

router.get('/special-schedules', getSpecialSchedules);
router.post('/special-schedules', protectAdmin, requireAdministrator, addSpecialSchedule);

module.exports = router;

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const {
  listAuthorities,
  getAuthority,
  createAuthority,
  updateAuthority,
  getAuthorityDashboard,
} = require('../controllers/authorityController');

router.get('/', listAuthorities);
router.get('/dashboard/me', protect, authorize('authority', 'admin'), getAuthorityDashboard);
router.get('/:id', getAuthority);
router.post('/', protect, authorize('admin'), createAuthority);
router.patch('/:id', protect, authorize('admin'), updateAuthority);

module.exports = router;

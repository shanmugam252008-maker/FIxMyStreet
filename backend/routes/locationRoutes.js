const express = require('express');
const router = express.Router();
const { reverseGeocodeHandler, nearbyIssuesHandler, identifyAuthorityHandler } = require('../controllers/locationController');

router.get('/reverse-geocode', reverseGeocodeHandler);
router.get('/nearby-issues', nearbyIssuesHandler);
router.post('/identify-authority', identifyAuthorityHandler);

module.exports = router;

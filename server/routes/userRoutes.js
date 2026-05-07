const express = require('express');
const { getUser } = require('../controllers/userController');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

router.get('/', requireAuth, getUser);

module.exports = router;

const express = require('express');
const rateLimit = require('express-rate-limit');
const { register, login, logout, refresh } = require('./auth.controller');
const { clientIpKey } = require('../../shared/middleware/clientIp');
const { registerValidation, validateRequest } = require('./auth.validator');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many refresh attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

router.post('/register', authLimiter, registerValidation, validateRequest, register);
router.post('/login',    authLimiter, registerValidation, validateRequest, login);
router.post('/logout',   logout);
router.post('/refresh',  refreshLimiter, refresh);

module.exports = router;

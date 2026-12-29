const prisma = require('../../shared/db/prisma');
const { verifyOAuthToken } = require('../verify/verify.controller');
const { idleExpiry, setRefreshCookie, clearRefreshCookie } = require('../../shared/services/session.service');
const { generateAccessToken, generateRefreshToken, hashToken } = require('../../shared/utils/jwt.util');

function getRefreshTokenFromCookies(req) {
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|;\s*)primid_rt=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

// ── Register ──────────────────────────────────────────────────────────────────
const register = async (req, res, next) => {
  try {
    const { method, provider, token } = req.body;

    if (method === 'phone') {
      return res.status(400).json({
        success: false,
        message: 'Use POST /api/verify/phone/initiate to start phone verification.',
      });
    }

    if (method === 'oauth') {
      return verifyOAuthToken(req, res, next);
    }

    return res.status(400).json({ success: false, message: 'method must be "phone" or "oauth".' });
  } catch (err) {
    next(err);
  }
};

// ── Login ─────────────────────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { method } = req.body;

    if (method === 'phone') {
      return res.status(400).json({
        success: false,
        message: 'Use POST /api/verify/phone/initiate to start phone verification.',
      });
    }

    if (method === 'oauth') {
      req.body._isLoginOnly = true;
      return verifyOAuthToken(req, res, next);
    }

    return res.status(400).json({ success: false, message: 'method must be "phone" or "oauth".' });
  } catch (err) {
    next(err);
  }
};

// ── Logout ────────────────────────────────────────────────────────────────────
// Every tier: revokes the presented refresh token and clears the cookie.
const logout = async (req, res, next) => {
  try {
    const rawToken = getRefreshTokenFromCookies(req);

    if (rawToken) {
      const hash = hashToken(rawToken);
      const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hash } });
      if (row && !row.revokedAt) {
        await prisma.refreshToken.update({
          where: { tokenHash: hash },
          data:  { revokedAt: new Date() },
        });
      }
      clearRefreshCookie(res);
    }

    return res.status(204).send();
  } catch (err) {
    next(err);
  }
};

// ── Refresh ───────────────────────────────────────────────────────────────────
// Single-use refresh token rotation, every tier. Rotation restarts the idle window but
// copies chainExpiresAt unchanged, so no chain outlives its absolute cap.
// Presenting an already-rotated token is a replay attack — revoke the entire
// chain and return 401.
const refresh = async (req, res, next) => {
  try {
    const rawToken = getRefreshTokenFromCookies(req);
    if (!rawToken) {
      return res.status(401).json({ success: false, message: 'No refresh token.' });
    }

    const hash = hashToken(rawToken);
    const row = await prisma.refreshToken.findUnique({
      where:   { tokenHash: hash },
      include: { user: { select: { id: true, currentTier: true } } },
    });

    if (!row) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token.' });
    }

    if (row.rotatedAt !== null) {
      // Replay attack — revoke all active refresh tokens for this user.
      await prisma.refreshToken.updateMany({
        where: { userId: row.userId, revokedAt: null },
        data:  { revokedAt: new Date() },
      });
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, code: 'REPLAY_DETECTED', message: 'Session invalidated. Please login again.' });
    }

    if (row.revokedAt !== null) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'Refresh token revoked. Please login again.' });
    }

    const now = new Date();

    if (now >= row.chainExpiresAt) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, code: 'SESSION_CAP_REACHED', message: 'Session expired. Please login again.' });
    }

    if (now >= row.expiresAt) {
      clearRefreshCookie(res);
      return res.status(401).json({ success: false, message: 'Refresh token expired. Please login again.' });
    }

    // Rotate: consume old token, issue new pair.
    const newRawToken = generateRefreshToken();
    const newHash     = hashToken(newRawToken);
    const expiresAt   = idleExpiry(row.user.currentTier, row.chainExpiresAt);

    const newRow = await prisma.refreshToken.create({
      data: { userId: row.userId, tokenHash: newHash, expiresAt, chainExpiresAt: row.chainExpiresAt },
    });

    await prisma.refreshToken.update({
      where: { id: row.id },
      data:  { rotatedAt: new Date(), replacedBy: newRow.id },
    });

    const accessToken = await generateAccessToken(row.user.id, row.user.currentTier);

    setRefreshCookie(res, newRawToken, expiresAt);

    return res.status(200).json({ success: true, accessToken });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, logout, refresh };

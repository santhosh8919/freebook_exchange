import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : null;
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
  try {
    const user = await User.findById(payload.id);
    if (!user) return res.status(401).json({ message: 'Account no longer exists' });
    req.user = user;
    next();
  } catch (error) { next(error); }
}

export function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'Not authorized' });
    next();
  };
}

export function socketAuth(io) {
  io.use(async (socket, next) => {
    let payload;
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      next(new Error('Invalid or expired token'));
      return;
    }
    try {
      const user = await User.findById(payload.id);
      if (!user || user.role === 'admin') return next(new Error('Chat is unavailable for this account'));
      socket.user = user;
      next();
    } catch (error) { next(error); }
  });
}

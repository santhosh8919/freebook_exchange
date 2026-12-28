import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  location: user.location,
  collegeName: user.collegeName
});

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role, location, collegeName } = req.body;
    if (!name?.trim() || !email?.trim() || !password || !location?.trim()) {
      return res.status(400).json({ message: 'Name, email, password and location are required' });
    }
    if (!['college', 'outside'].includes(role)) return res.status(400).json({ message: 'Choose College or Outside account' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    if (role === 'college' && !collegeName?.trim()) return res.status(400).json({ message: 'College name is required' });
    const user = await User.create({
      name: name.trim(), email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12),
      role, location: location.trim(), collegeName: role === 'college' ? collegeName.trim() : ''
    });
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' });
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, admin } = req.body;
    const user = await User.findOne({ email: email?.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ message: 'Email or password is incorrect' });
    }
    if (admin ? user.role !== 'admin' : user.role === 'admin') {
      return res.status(403).json({ message: admin ? 'Use an admin account' : 'Use the admin login page' });
    }
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: publicUser(user) });
  } catch (error) { next(error); }
});

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;

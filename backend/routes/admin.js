import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Book from '../models/Book.js';
import ExchangeRequest from '../models/ExchangeRequest.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import AdminAudit from '../models/AdminAudit.js';
import { authenticate, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, allowRoles('admin'));
const invalidId = (id) => !mongoose.isValidObjectId(id);

router.get('/stats', async (req, res, next) => {
  try {
    const [totalUsers, collegeUsers, outsideUsers, totalBooks, availableBooks, totalRequests] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }), User.countDocuments({ role: 'college' }),
      User.countDocuments({ role: 'outside' }), Book.countDocuments(), Book.countDocuments({ availability: 'available' }),
      ExchangeRequest.countDocuments()
    ]);
    res.json({ totalUsers, collegeUsers, outsideUsers, totalBooks, availableBooks, totalRequests });
  } catch (error) { next(error); }
});
router.get('/users', async (req, res, next) => {
  try { res.json(await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 })); } catch (error) { next(error); }
});
router.post('/users', async (req, res, next) => {
  try {
    const { name, email, password, role, location, collegeName } = req.body;
    if (!name?.trim() || !email?.trim() || !password || !location?.trim() || !['college', 'outside'].includes(role)) {
      return res.status(400).json({ message: 'Valid name, email, password, role and location are required' });
    }
    if (password.length < 8 || (role === 'college' && !collegeName?.trim())) return res.status(400).json({ message: 'Password must be 8+ characters; college users need a college name' });
    res.status(201).json(await User.create({
      name: name.trim(), email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12),
      role, location: location.trim(), collegeName: role === 'college' ? collegeName.trim() : ''
    }));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email already exists' });
    next(error);
  }
});
router.patch('/users/:id', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid user id' });
    const user = await User.findOne({ _id: req.params.id, role: { $ne: 'admin' } });
    if (!user) return res.status(404).json({ message: 'User not found' });
    for (const field of ['name', 'email', 'location', 'collegeName']) {
      if (req.body[field] !== undefined) user[field] = String(req.body[field]).trim();
    }
    if (req.body.role !== undefined) {
      if (!['college', 'outside'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid role' });
      user.role = req.body.role;
    }
    if (user.role === 'college' && !user.collegeName?.trim()) {
      return res.status(400).json({ message: 'College users need a college name' });
    }
    if (req.body.email !== undefined) user.email = String(req.body.email).trim().toLowerCase();
    if (req.body.password) {
      if (req.body.password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
      user.passwordHash = await bcrypt.hash(req.body.password, 12);
    }
    await user.save();
    res.json(user);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email already exists' });
    next(error);
  }
});
router.delete('/users/:id', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid user id' });
    const user = await User.findOneAndDelete({ _id: req.params.id, role: { $ne: 'admin' } });
    if (!user) return res.status(404).json({ message: 'User not found' });
    await Promise.all([
      Book.deleteMany({ owner: user.id }),
      ExchangeRequest.deleteMany({ $or: [{ requester: user.id }, { owner: user.id }] }),
      Message.deleteMany({ $or: [{ senderId: user.id }, { receiverId: user.id }] })
    ]);
    const conversations = await Conversation.find({ participants: user.id }).select('_id');
    await Conversation.deleteMany({ participants: user.id });
    await Message.deleteMany({ conversationId: { $in: conversations.map((conversation) => conversation.id) } });
    res.json({ message: 'User and their related content deleted' });
  } catch (error) { next(error); }
});
router.get('/books', async (req, res, next) => {
  try { res.json(await Book.find().populate('owner', 'name email role').sort({ createdAt: -1 })); } catch (error) { next(error); }
});
router.get('/requests', async (req, res, next) => {
  try { res.json(await ExchangeRequest.find().populate('book').populate('requester', 'name email').populate('owner', 'name email').sort({ createdAt: -1 })); } catch (error) { next(error); }
});
router.patch('/requests/:id', async (req, res, next) => {
  try {
    if (!['approved', 'rejected', 'pending'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid request status' });
    const request = await ExchangeRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    if (req.body.status === 'approved' && request.status !== 'approved') {
      const book = await Book.findOneAndUpdate(
        { _id: request.book, availability: 'available' },
        { availability: 'unavailable' },
        { new: true }
      );
      if (!book) return res.status(409).json({ message: 'This book is no longer available' });
      await ExchangeRequest.updateMany(
        { book: book.id, status: 'pending', _id: { $ne: request.id } },
        { status: 'rejected' }
      );
    }
    request.status = req.body.status;
    await request.save();
    res.json(request);
  } catch (error) { next(error); }
});
router.delete('/requests/:id', async (req, res, next) => {
  try {
    const request = await ExchangeRequest.findByIdAndDelete(req.params.id);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    res.json({ message: 'Request deleted' });
  } catch (error) { next(error); }
});

router.get('/conversations', async (req, res, next) => {
  try {
    const filter = {};
    if (['COLLEGE', 'OUTSIDE'].includes(req.query.communityType)) filter.communityType = req.query.communityType;
    const conversations = await Conversation.find(filter).populate('participants', 'name email role').sort({ updatedAt: -1 });
    const search = String(req.query.search || '').trim().toLowerCase();
    const matches = conversations.filter((conversation) => !search || conversation.participants.some((person) => person.name.toLowerCase().includes(search)));
    res.json(await Promise.all(matches.map(async (conversation) => ({
      ...conversation.toObject(),
      lastMessage: await Message.findOne({ conversationId: conversation.id }).sort({ createdAt: -1 })
    }))));
  } catch (error) { next(error); }
});
router.get('/conversations/:id/messages', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid conversation id' });
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
    res.json(await Message.find({ conversationId: conversation.id }).populate('senderId', 'name email').populate('receiverId', 'name email').sort({ createdAt: 1 }));
  } catch (error) { next(error); }
});
router.delete('/messages/:id', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid message id' });
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    await AdminAudit.create({ admin: req.user.id, action: 'delete_message', targetType: 'Message', targetId: message.id, details: `Deleted message from conversation ${message.conversationId}` });
    await message.deleteOne();
    req.app.get('io').to(String(message.conversationId)).emit('message-deleted', { messageId: message.id });
    res.json({ message: 'Message deleted' });
  } catch (error) { next(error); }
});
router.delete('/conversations/:id', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid conversation id' });
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: 'Conversation not found' });
    const messageCount = await Message.countDocuments({ conversationId: conversation.id });
    await AdminAudit.create({ admin: req.user.id, action: 'delete_conversation', targetType: 'Conversation', targetId: conversation.id, details: `Deleted conversation with ${messageCount} messages` });
    await Message.deleteMany({ conversationId: conversation.id });
    await conversation.deleteOne();
    req.app.get('io').to(String(conversation.id)).emit('conversation-deleted', { conversationId: conversation.id });
    res.json({ message: 'Conversation and messages deleted' });
  } catch (error) { next(error); }
});

export default router;

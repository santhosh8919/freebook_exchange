import { Router } from 'express';
import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { authenticate, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, allowRoles('college', 'outside'));
const typeFor = (role) => role === 'college' ? 'COLLEGE' : 'OUTSIDE';
const isMember = (conversation, userId) => conversation.participants.some((id) => String(id) === String(userId));
const invalidId = (id) => !mongoose.isValidObjectId(id);

router.get('/users', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const filter = { role: req.user.role, _id: { $ne: req.user.id } };
    if (search) filter.name = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find(filter).select('name role location collegeName').limit(30);
    res.json(users);
  } catch (error) { next(error); }
});

router.get('/conversations', async (req, res, next) => {
  try {
    const type = typeFor(req.user.role);
    const conversations = await Conversation.find({ participants: req.user.id, communityType: type })
      .populate('participants', 'name role location collegeName').sort({ updatedAt: -1 });
    const online = req.app.get('onlineUsers');
    const rows = await Promise.all(conversations.map(async (conversation) => {
      const other = conversation.participants.find((person) => String(person._id) !== req.user.id);
      const [lastMessage, unreadCount] = await Promise.all([
        Message.findOne({ conversationId: conversation.id }).sort({ createdAt: -1 }),
        Message.countDocuments({ conversationId: conversation.id, receiverId: req.user.id, isRead: false })
      ]);
      return { ...conversation.toObject(), other, lastMessage, unreadCount, online: online.has(String(other?._id)) };
    }));
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/conversations', async (req, res, next) => {
  try {
    const participantId = req.body.participantId;
    if (invalidId(participantId)) return res.status(400).json({ message: 'A valid participantId is required' });
    if (participantId === req.user.id) return res.status(400).json({ message: 'You cannot start a conversation with yourself' });
    const other = await User.findById(participantId).select('name role location collegeName');
    if (!other || other.role !== req.user.role || other.role === 'admin') {
      return res.status(403).json({ message: 'You can only chat with users in your community' });
    }
    const type = typeFor(req.user.role);
    let conversation = await Conversation.findOne({
      communityType: type, participants: { $all: [req.user.id, other.id], $size: 2 }
    }).populate('participants', 'name role location collegeName');
    if (!conversation) {
      conversation = await Conversation.create({ participants: [req.user.id, other.id], communityType: type });
      await conversation.populate('participants', 'name role location collegeName');
    }
    res.status(201).json(conversation);
  } catch (error) { next(error); }
});

router.get('/conversations/:id/messages', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid conversation id' });
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation || conversation.communityType !== typeFor(req.user.role) || !isMember(conversation, req.user.id)) {
      return res.status(404).json({ message: 'Conversation not found' });
    }
    await Message.updateMany({ conversationId: conversation.id, receiverId: req.user.id }, { isRead: true });
    res.json(await Message.find({ conversationId: conversation.id }).populate('senderId', 'name').populate('receiverId', 'name').sort({ createdAt: 1 }));
  } catch (error) { next(error); }
});

router.post('/conversations/:id/messages', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid conversation id' });
    const text = String(req.body.message || '').trim();
    if (!text || text.length > 4000) return res.status(400).json({ message: 'Message must contain 1 to 4000 characters' });
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation || conversation.communityType !== typeFor(req.user.role) || !isMember(conversation, req.user.id)) {
      return res.status(404).json({ message: 'Conversation not found' });
    }
    const receiverId = conversation.participants.find((id) => String(id) !== req.user.id);
    const message = await Message.create({ conversationId: conversation.id, senderId: req.user.id, receiverId, message: text });
    await Conversation.findByIdAndUpdate(conversation.id, { updatedAt: new Date() });
    const populated = await message.populate(['senderId', 'receiverId']);
    req.app.get('io').to(String(conversation.id)).emit('new-message', populated);
    res.status(201).json(populated);
  } catch (error) { next(error); }
});

router.delete('/messages/:id', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid message id' });
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    const conversation = await Conversation.findById(message.conversationId);
    if (!conversation || !isMember(conversation, req.user.id)) return res.status(404).json({ message: 'Message not found' });
    if (String(message.senderId) !== req.user.id) return res.status(403).json({ message: 'You can only delete your own messages' });
    await message.deleteOne();
    req.app.get('io').to(String(conversation.id)).emit('message-deleted', { messageId: message.id });
    res.json({ message: 'Message deleted' });
  } catch (error) { next(error); }
});

router.delete('/conversations/:id', async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ message: 'Invalid conversation id' });
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation || conversation.communityType !== typeFor(req.user.role) || !isMember(conversation, req.user.id)) {
      return res.status(404).json({ message: 'Conversation not found' });
    }
    await Message.deleteMany({ conversationId: conversation.id });
    await conversation.deleteOne();
    req.app.get('io').to(String(conversation.id)).emit('conversation-deleted', { conversationId: conversation.id });
    res.json({ message: 'Conversation deleted' });
  } catch (error) { next(error); }
});

export function registerChatSockets(io, app) {
  io.on('connection', (socket) => {
    const userId = String(socket.user.id);
    const online = app.get('onlineUsers');
    const community = typeFor(socket.user.role);
    online.set(userId, (online.get(userId) || 0) + 1);
    socket.join(community);
    io.to(community).emit('presence', { userId, online: true });
    socket.on('join-conversation', async (conversationId) => {
      if (!mongoose.isValidObjectId(conversationId)) return;
      const conversation = await Conversation.findById(conversationId).select('participants communityType');
      if (conversation && conversation.communityType === typeFor(socket.user.role) && isMember(conversation, userId)) {
        socket.join(String(conversation._id));
      }
    });
    socket.on('leave-conversation', (conversationId) => socket.leave(String(conversationId)));
    socket.on('disconnect', () => {
      const count = (online.get(userId) || 1) - 1;
      if (count > 0) online.set(userId, count);
      else {
        online.delete(userId);
        io.to(community).emit('presence', { userId, online: false });
      }
    });
  });
}

export default router;

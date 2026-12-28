import { Router } from 'express';
import Book from '../models/Book.js';
import ExchangeRequest from '../models/ExchangeRequest.js';
import User from '../models/User.js';
import { authenticate, allowRoles } from '../middleware/auth.js';

const router = Router();
const fields = ['title', 'author', 'category', 'description', 'condition', 'imageUrl', 'location'];
function bookInput(body) {
  const input = {};
  for (const field of fields) if (body[field] !== undefined) input[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
  return input;
}

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.available !== 'false') filter.availability = 'available';
    if (req.query.category) filter.category = req.query.category;
    if (req.query.location) filter.location = new RegExp(String(req.query.location).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (req.query.search) {
      const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ title: new RegExp(escaped, 'i') }, { author: new RegExp(escaped, 'i') }];
    }
    res.json(await Book.find(filter).populate('owner', 'name role').sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});

router.post('/', authenticate, allowRoles('college', 'outside', 'admin'), async (req, res, next) => {
  try {
    const input = bookInput(req.body);
    if (!input.title || !input.author || !input.category || !input.condition || !input.location) {
      return res.status(400).json({ message: 'Title, author, category, condition and location are required' });
    }
    let owner = req.user;
    if (req.user.role === 'admin') {
      owner = await User.findOne({
        _id: req.body.owner,
        role: { $in: ['college', 'outside'] }
      });
      if (!owner) return res.status(400).json({ message: 'Choose a valid member as the book owner' });
    }
    res.status(201).json(await Book.create({
      ...input, owner: owner.id, ownerName: owner.name, ownerType: owner.role
    }));
  } catch (error) { next(error); }
});

router.patch('/:id', authenticate, allowRoles('college', 'outside', 'admin'), async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Book not found' });
    if (req.user.role !== 'admin' && String(book.owner) !== req.user.id) return res.status(403).json({ message: 'You can only edit your own books' });
    const updates = bookInput(req.body);
    if (req.user.role === 'admin' && ['available', 'unavailable'].includes(req.body.availability)) updates.availability = req.body.availability;
    Object.assign(book, updates);
    await book.save();
    res.json(book);
  } catch (error) { next(error); }
});

router.delete('/:id', authenticate, allowRoles('college', 'outside', 'admin'), async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Book not found' });
    if (req.user.role !== 'admin' && String(book.owner) !== req.user.id) return res.status(403).json({ message: 'You can only delete your own books' });
    await ExchangeRequest.deleteMany({ book: book.id });
    await book.deleteOne();
    res.json({ message: 'Book deleted' });
  } catch (error) { next(error); }
});

export default router;

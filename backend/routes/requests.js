import { Router } from 'express';
import ExchangeRequest from '../models/ExchangeRequest.js';
import Book from '../models/Book.js';
import { authenticate, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, allowRoles('college', 'outside'));

router.get('/', async (req, res, next) => {
  try {
    const requests = await ExchangeRequest.find({ $or: [{ requester: req.user.id }, { owner: req.user.id }] })
      .populate('book').populate('requester', 'name role').populate('owner', 'name role').sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const book = await Book.findById(req.body.bookId);
    if (!book || book.availability !== 'available') return res.status(404).json({ message: 'Available book not found' });
    if (String(book.owner) === req.user.id) return res.status(400).json({ message: 'You cannot request your own book' });
    const existing = await ExchangeRequest.findOne({ book: book.id, requester: req.user.id, status: 'pending' });
    if (existing) return res.status(409).json({ message: 'You already have a pending request for this book' });
    const request = await ExchangeRequest.create({
      book: book.id, requester: req.user.id, owner: book.owner, message: String(req.body.message || '').trim()
    });
    res.status(201).json(await request.populate(['book', 'requester', 'owner']));
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!['approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Status must be approved or rejected' });
    const request = await ExchangeRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    if (String(request.owner) !== req.user.id) return res.status(403).json({ message: 'Only the book owner can respond to this request' });
    if (request.status !== 'pending') return res.status(409).json({ message: 'This request has already been resolved' });
    if (req.body.status === 'approved') {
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

router.delete('/:id', async (req, res, next) => {
  try {
    const request = await ExchangeRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: 'Request not found' });
    if (String(request.requester) !== req.user.id && String(request.owner) !== req.user.id) {
      return res.status(403).json({ message: 'You cannot delete this request' });
    }
    await request.deleteOne();
    res.json({ message: 'Request deleted' });
  } catch (error) { next(error); }
});

export default router;

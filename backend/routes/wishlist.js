import { Router } from 'express';
import Book from '../models/Book.js';
import Wishlist from '../models/Wishlist.js';
import { authenticate, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, allowRoles('college', 'outside'));

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req, res, next) => {
  try {
    const items = await Wishlist.find({ user: req.user.id }).sort({ createdAt: -1 });
    const withMatches = await Promise.all(items.map(async (item) => {
      const filter = {
        availability: 'available',
        owner: { $ne: req.user.id },
        title: new RegExp(escapeRegex(item.title), 'i')
      };
      if (item.category) filter.category = new RegExp(`^${escapeRegex(item.category)}$`, 'i');
      const matches = await Book.find(filter)
        .populate('owner', 'name role')
        .sort({ createdAt: -1 })
        .limit(12);
      return { ...item.toObject(), matches };
    }));
    res.json(withMatches);
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : '';
    if (!title) return res.status(400).json({ message: 'A book title is required' });
    if (title.length > 160 || category.length > 80) {
      return res.status(400).json({ message: 'Title or category is too long' });
    }

    const titlePattern = new RegExp(`^${escapeRegex(title)}$`, 'i');
    const categoryPattern = category ? new RegExp(`^${escapeRegex(category)}$`, 'i') : /^$/;
    const existing = await Wishlist.findOne({
      user: req.user.id,
      title: titlePattern,
      category: categoryPattern
    });
    if (existing) return res.status(409).json({ message: 'You already watch this title and category' });

    const item = await Wishlist.create({ user: req.user.id, title, category });
    res.status(201).json(item);
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const item = await Wishlist.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!item) return res.status(404).json({ message: 'Wishlist item not found' });
    res.json({ message: 'Wishlist item removed' });
  } catch (error) { next(error); }
});

export default router;

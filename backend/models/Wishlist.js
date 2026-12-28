import mongoose from 'mongoose';

const wishlistSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, trim: true, maxlength: 80, default: '' }
}, { timestamps: true });

wishlistSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('Wishlist', wishlistSchema);

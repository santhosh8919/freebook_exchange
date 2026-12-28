import mongoose from 'mongoose';

const bookSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  author: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  condition: { type: String, enum: ['New', 'Good', 'Used'], required: true },
  imageUrl: {
    type: String, trim: true, default: '',
    validate: {
      validator: (value) => !value || /^https?:\/\/\S+$/i.test(value),
      message: 'Image URL must use http or https'
    }
  },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ownerName: { type: String, required: true },
  ownerType: { type: String, enum: ['college', 'outside'], required: true },
  location: { type: String, required: true, trim: true },
  availability: { type: String, enum: ['available', 'unavailable'], default: 'available' }
}, { timestamps: true });

export default mongoose.model('Book', bookSchema);

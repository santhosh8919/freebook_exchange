import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: {
    type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
  },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['college', 'outside', 'admin'], required: true },
  location: { type: String, trim: true, maxlength: 120, default: '' },
  collegeName: {
    type: String, trim: true, maxlength: 120, default: '',
    required: function requiredForCollege() { return this.role === 'college'; }
  }
}, { timestamps: true });

export default mongoose.model('User', userSchema);

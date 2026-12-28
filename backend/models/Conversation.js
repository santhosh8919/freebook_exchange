import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema({
  participants: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    validate: {
      validator: (participants) => participants.length === 2 && String(participants[0]) !== String(participants[1]),
      message: 'A conversation must have two different participants'
    }
  },
  communityType: { type: String, enum: ['COLLEGE', 'OUTSIDE'], required: true }
}, { timestamps: true });

conversationSchema.index({ participants: 1, communityType: 1 });
export default mongoose.model('Conversation', conversationSchema);

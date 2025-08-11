import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const VideoSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  cloudinary_id: { type: String, required: true },
  url: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

export default model('Video', VideoSchema);
// models/Video.js
import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const VideoSchema = new Schema({
  title: { type: String },
  description: { type: String },
  cloudinary_id: { type: String, required: true },
  url: { type: String, required: true },
  thumbnailUrl: { type: String }, // 👈 NEW
  createdAt: { type: Date, default: Date.now }
});

export default model('Video', VideoSchema);

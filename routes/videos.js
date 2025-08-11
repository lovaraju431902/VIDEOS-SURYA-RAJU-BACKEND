import express from 'express';
import multer from 'multer';
import streamifier from 'streamifier';
import { v2 as cloudinary } from 'cloudinary';
import Video from '../models/Video.js';
import dotenv from 'dotenv';

dotenv.config();
const router = express.Router();

// multer memory storage to get buffer
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Upload endpoint (admin)
router.post('/upload', upload.single('video'), async (req, res) => {
  try {
    // very simple admin key check
    // const adminKey = req.headers['key'] || req.body.adminKey;
    // if (!adminKey || adminKey !== process.env.ADMIN_UPLOAD_KEY) {
    //   return res.status(401).json({ message: 'Unauthorized: invalid admin key' });
    // }

    // Extract the admin key from either:
// 1. Request headers: 'key'
// 2. Request body: adminKey
const adminKeyFromHeader = req.headers['key'];
const adminKeyFromBody = req.body.adminKey;

// Use whichever was provided
const providedAdminKey = adminKeyFromHeader || adminKeyFromBody;

// Compare with the secret key stored in environment variables
if (!providedAdminKey) {
  return res.status(401).json({
    message: 'Unauthorized: No admin key provided'
  });
}

if (providedAdminKey !== process.env.ADMIN_UPLOAD_KEY) {
  return res.status(401).json({
    message: 'Unauthorized: Invalid admin key'
  });
}

// ✅ If code reaches here, admin key is valid — continue with upload


    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const { originalname, buffer } = req.file;
    const { title = originalname, description = '' } = req.body;

    // upload stream
    const uploadFromBuffer = (buffer) => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { resource_type: 'video', folder: 'video-share' },
          (error, result) => {
            if (error) return reject(error);
            resolve(result);
          }
        );
        streamifier.createReadStream(buffer).pipe(stream);
      });
    };

    const result = await uploadFromBuffer(buffer);

    const video = new Video({
      title,
      description,
      cloudinary_id: result.public_id,
      url: result.secure_url
    });

    await video.save();

    res.json({ message: 'Uploaded', video });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Upload failed', error: err.message });
  }
});

// Get all videos
router.get('/', async (req, res) => {
  try {
    const videos = await Video.find().sort({ createdAt: -1 });
    res.json(videos);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch videos' });
  }
});

// Optional: delete video
router.delete('/:id', async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: 'Not found' });

    // remove from cloudinary
    await cloudinary.uploader.destroy(video.cloudinary_id, { resource_type: 'video' });
    await video.deleteOne();

    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Delete failed', error: err.message });
  }
});

export default router;
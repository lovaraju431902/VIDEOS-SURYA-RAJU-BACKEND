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
router.post('/upload', upload.single('video'), async (req, res) => {
  try {
    const adminKeyFromHeader = req.headers['key'];
    const adminKeyFromBody = req.body.adminKey;
    const providedAdminKey = adminKeyFromHeader || adminKeyFromBody;

    if (!providedAdminKey) {
      return res.status(401).json({ message: 'Unauthorized: No admin key provided' });
    }
    if (providedAdminKey !== process.env.ADMIN_UPLOAD_KEY) {
      return res.status(401).json({ message: 'Unauthorized: Invalid admin key' });
    }

    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const { originalname, buffer } = req.file;
    const { title = originalname, description = '' } = req.body;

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

    // 1️⃣ Upload video
    const result = await uploadFromBuffer(buffer);

    // 2️⃣ Generate thumbnail (frame at 3 seconds)
    const thumbnailUrl = cloudinary.url(result.public_id + '.jpg', {
      resource_type: 'video',
      format: 'jpg',
      transformation: [
        { start_offset: '3' }, // frame at 3 seconds
        { width: 400, height: 250, crop: 'fill' } // resize nicely
      ]
    });
    //cut url
    function cutUrlAtJpg(url) {
  const index = url.indexOf('.jpg');
  if (index !== -1) {
    return url.substring(0, index + 4); // +4 to include ".jpg"
  }
  return url; // If no .jpg found, return original
}

const cleanUrl = cutUrlAtJpg(thumbnailUrl);

console.log(cleanUrl);
// Output: https://res.cloudinary.com/dpbkjw27p/video/upload/so_3/c_fill,h_250,w_400/v1/video-share/c1sui9kz4ogzwy3rs2gz.jpg

    // 3️⃣ Save in DB
    const video = new Video({
      title,
      description,
      cloudinary_id: result.public_id,
      url: result.secure_url,
      thumbnailUrl:cleanUrl
    });

    await video.save();
    console.log('Video uploaded:', video);

    res.json({ message: 'Uploaded', video });
  } catch (err) {
    console.error("ffdvdvdv",err);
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
     const adminKeyFromHeader = req.headers['key'];
     if(adminKeyFromHeader !== process.env.ADMIN_UPLOAD_KEY) {
      return res.status(401).json({ message: 'Unauthorized: Invalid admin key' });}
    // remove from cloudinary
    await cloudinary.uploader.destroy(video.cloudinary_id, { resource_type: 'video' });
    await video.deleteOne();

    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Delete failed', error: err.message });
    console.log(err);
  }
});

export default router;




import express from "express";
import multer from 'multer';
import {
  signup,
  login,
  updateUser,
  changePassword,
  deleteUser,
  uploadProfilePicture,
  getProfilePicture,
  deleteProfilePicture
} from "../controllers/authController.js";
import { authenticateToken } from "../middleware/authMiddleware.js";

const router = express.Router();
const profilePictureUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
    }
    callback(null, true);
  }
});

const handleProfilePictureUpload = (req, res, next) => {
  profilePictureUpload.single('profilePicture')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Profile pictures must be 5 MB or smaller.' });
    }
    res.status(400).json({ message: 'Upload a PNG, JPEG, or WebP image.' });
  });
};

// Authentication routes (public)
router.post("/signup", signup);
router.post("/login", login);

// Protected routes (require JWT)
router.put("/update/:id", authenticateToken, updateUser);
router.put("/change-password/:id", authenticateToken, changePassword);
router.delete("/delete/:id", authenticateToken, deleteUser);
router.get('/profile-picture', authenticateToken, getProfilePicture);
router.put('/profile-picture', authenticateToken, handleProfilePictureUpload, uploadProfilePicture);
router.delete('/profile-picture', authenticateToken, deleteProfilePicture);

export default router;
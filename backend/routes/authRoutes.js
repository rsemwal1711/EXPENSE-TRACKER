import express from "express";
import multer from 'multer';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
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
import User from '../models/User.js';
import { generateToken } from '../middleware/authMiddleware.js';

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const googleCallbackUrl =
  process.env.GOOGLE_CALLBACK_URL ||
  'https://expense-tracker-backend-1ttg.onrender.com/users/auth/google/callback';
const frontendUrl =
  process.env.FRONTEND_URL ||
  'https://expense-tracker-frontend-8171.onrender.com';

export const googleOAuthConfigured =
  Boolean(googleClientId && googleClientSecret) &&
  !googleClientId.includes('your-google-client') &&
  !googleClientSecret.includes('your-google-client');

if (googleOAuthConfigured) {
  passport.use(new GoogleStrategy(
    {
      clientID: googleClientId,
      clientSecret: googleClientSecret,
      callbackURL: googleCallbackUrl
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase();
        if (!email) return done(new Error('Google account has no available email.'));

        let user = await User.findOne({
          $or: [{ googleId: profile.id }, { email }]
        }).maxTimeMS(10000);

        if (user) {
          if (!user.googleId || user.provider === 'local') {
            user.googleId = profile.id;
            user.provider = 'google';
            user.profilePicture = profile.photos?.[0]?.value || user.profilePicture;
            await user.save();
          }
        } else {
          user = await User.create({
            name: profile.displayName || 'Google User',
            email,
            googleId: profile.id,
            provider: 'google',
            profilePicture: profile.photos?.[0]?.value,
            expenses: []
          });
        }

        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  ));
}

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
router.get('/auth/google', (req, res, next) => {
  if (!googleOAuthConfigured) {
    return res.status(503).json({ message: 'Google OAuth is not configured.' });
  }
  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false
  })(req, res, next);
});

router.get('/auth/google/callback',
  (req, res, next) => {
    if (!googleOAuthConfigured) {
      return res.redirect(`${frontendUrl}/login?error=google_oauth_not_configured`);
    }
    return passport.authenticate('google', {
      session: false,
      failureRedirect: `${frontendUrl}/login?error=google_auth_failed`
    })(req, res, next);
  },
  (req, res) => {
    const user = req.user;
    if (!user) {
      return res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }

    const token = generateToken(user);
    const safeUser = {
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email
    };
    const encodedUser = Buffer.from(JSON.stringify(safeUser)).toString('base64url');
    return res.redirect(
      `${frontendUrl}/oauth/callback?token=${encodeURIComponent(token)}&user=${encodeURIComponent(encodedUser)}`
    );
  }
);

// Protected routes (require JWT)
router.put("/update/:id", authenticateToken, updateUser);
router.put("/change-password/:id", authenticateToken, changePassword);
router.delete("/delete/:id", authenticateToken, deleteUser);
router.get('/profile-picture', authenticateToken, getProfilePicture);
router.put('/profile-picture', authenticateToken, handleProfilePictureUpload, uploadProfilePicture);
router.delete('/profile-picture', authenticateToken, deleteProfilePicture);

export default router;
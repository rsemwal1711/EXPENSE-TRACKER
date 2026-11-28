import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUser = vi.hoisted(() => ({
  findById: vi.fn(),
  findByIdAndUpdate: vi.fn()
}));

vi.mock('../models/User.js', () => ({ default: mockUser }));

const {
  deleteProfilePicture,
  getProfilePicture,
  uploadProfilePicture
} = await import('../controllers/authController.js');

const response = () => ({
  status: vi.fn().mockReturnThis(),
  json: vi.fn(),
  set: vi.fn().mockReturnThis(),
  send: vi.fn()
});

const query = (value) => ({
  maxTimeMS: vi.fn().mockResolvedValue(value)
});

describe('profile picture controller', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores a valid image on the authenticated user document', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    mockUser.findByIdAndUpdate.mockReturnValue(query({ _id: 'user-id' }));
    const res = response();

    await uploadProfilePicture({
      user: { id: 'user-id' },
      file: { buffer: image, mimetype: 'image/jpeg' }
    }, res);

    expect(mockUser.findByIdAndUpdate).toHaveBeenCalledWith(
      'user-id',
      { profilePictureData: image, profilePictureContentType: 'image/jpeg' },
      { new: true, runValidators: true }
    );
    expect(res.json).toHaveBeenCalledWith({ message: 'Profile picture uploaded successfully.' });
  });

  it('rejects file content that does not match an allowed image signature', async () => {
    const res = response();

    await uploadProfilePicture({
      user: { id: 'user-id' },
      file: { buffer: Buffer.from('not an image'), mimetype: 'image/png' }
    }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockUser.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('serves the stored image with its content type', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    mockUser.findById.mockReturnValue(query({
      profilePictureData: image,
      profilePictureContentType: 'image/jpeg'
    }));
    const res = response();

    await getProfilePicture({ user: { id: 'user-id' } }, res);

    expect(res.set).toHaveBeenCalledWith('Content-Type', 'image/jpeg');
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    expect(res.send).toHaveBeenCalledWith(image);
  });

  it('removes only the authenticated user profile picture', async () => {
    mockUser.findByIdAndUpdate.mockReturnValue(query({ _id: 'user-id' }));
    const res = response();

    await deleteProfilePicture({ user: { id: 'user-id' } }, res);

    expect(mockUser.findByIdAndUpdate).toHaveBeenCalledWith(
      'user-id',
      { $unset: { profilePictureData: 1, profilePictureContentType: 1 } },
      { new: true }
    );
    expect(res.json).toHaveBeenCalledWith({ message: 'Profile picture removed successfully.' });
  });
});

import { describe, expect, it } from 'vitest';
import { generateToken, verifyToken } from '../middleware/authMiddleware.js';

describe('JWT session lifetime', () => {
  it('keeps issued login tokens valid for 30 days', () => {
    const token = generateToken({ _id: 'user-id', email: 'user@example.com' });
    const payload = verifyToken(token);

    expect(payload.exp - payload.iat).toBe(30 * 24 * 60 * 60);
  });
});

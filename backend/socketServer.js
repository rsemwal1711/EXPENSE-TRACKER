import { Server } from 'socket.io';
import { verifyToken } from './middleware/authMiddleware.js';

export const createRealtimeServer = (httpServer, allowedOrigins) => {
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const user = verifyToken(token);
      if (!user.id) return next(new Error('Invalid authentication token'));
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', socket => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
};

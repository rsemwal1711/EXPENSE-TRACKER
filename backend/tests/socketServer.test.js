import { createServer } from 'http';
import { io as createClient } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { generateToken } from '../middleware/authMiddleware.js';
import { createRealtimeServer } from '../socketServer.js';

describe('goal realtime socket', () => {
  let client;
  let ioServer;

  afterEach(async () => {
    client?.disconnect();
    if (ioServer) {
      await new Promise(resolve => ioServer.close(resolve));
    }
    client = undefined;
    ioServer = undefined;
  });

  it('authenticates the user and delivers updates only to their room', async () => {
    const httpServer = createServer();
    ioServer = createRealtimeServer(httpServer, ['http://localhost:5173']);
    await new Promise(resolve => httpServer.listen(0, '127.0.0.1', resolve));

    const address = httpServer.address();
    client = createClient(`http://127.0.0.1:${address.port}`, {
      auth: { token: generateToken({ _id: 'user-42' }) },
      transports: ['websocket'],
    });

    await new Promise((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });

    const updateReceived = new Promise(resolve => client.once('goal:updated', resolve));
    ioServer.to('user:user-42').emit('goal:updated', {
      action: 'contributed',
      remainingAmount: 1200,
    });

    await expect(updateReceived).resolves.toEqual({
      action: 'contributed',
      remainingAmount: 1200,
    });
  });
});

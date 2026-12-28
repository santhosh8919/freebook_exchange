import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import cors from 'cors';
import { Server } from 'socket.io';
import connectDB from './config/db.js';
import { socketAuth } from './middleware/auth.js';
import { registerChatSockets } from './routes/chat.js';
import authRoutes from './routes/auth.js';
import bookRoutes from './routes/books.js';
import requestRoutes from './routes/requests.js';
import wishlistRoutes from './routes/wishlist.js';
import chatRoutes from './routes/chat.js';
import adminRoutes from './routes/admin.js';

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
const app = express();
const server = http.createServer(app);
const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins = new Set([
  ...configuredOrigins,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
const corsOrigin = (origin, callback) => {
  if (!origin || allowedOrigins.has(origin)) return callback(null, true);
  return callback(new Error(`Origin not allowed by CORS: ${origin}`));
};
const io = new Server(server, { cors: { origin: corsOrigin, methods: ['GET', 'POST', 'PATCH', 'DELETE'] } });
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '1mb' }));
app.set('io', io);
app.set('onlineUsers', new Map());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', chatRoutes);
app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier' });
  console.error(error);
  res.status(500).json({ message: 'Internal server error' });
});

socketAuth(io);
registerChatSockets(io, app);
const port = Number(process.env.PORT || 5000);
connectDB().then(() => server.listen(port, () => console.log(`FreeBook API listening on port ${port}`)))
  .catch((error) => { console.error('Could not start API:', error); process.exit(1); });

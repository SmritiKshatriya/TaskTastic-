require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || '';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- In-memory fallback (if Mongo unavailable) ----
const inMemory = {
  enabled: false,
  tasks: new Map(),
};

// ---- Mongo Connection ----
async function connectMongo() {
  if (!MONGO_URI) {
    console.warn('MONGO_URI not set. Falling back to in-memory store.');
    inMemory.enabled = true;
    return;
  }
  try {
    await mongoose.connect(MONGO_URI, { dbName: process.env.MONGO_DB || 'tasktastic' });
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection failed. Using in-memory store.', err.message);
    inMemory.enabled = true;
  }
}

// ---- SSE (Server-Sent Events) ----
const sseClients = new Set();

app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const client = { res };
  sseClients.add(client);

  res.write(`event: hello\n`);
  res.write(`data: ${JSON.stringify({ message: 'welcome' })}\n\n`);

  req.on('close', () => {
    sseClients.delete(client);
  });
});

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const { res } of sseClients) {
    try { res.write(payload); } catch (_) {}
  }
}

// ---- Routes ----
const taskRouter = require('./routes/tasks')(broadcast, inMemory);
app.use('/api/tasks', taskRouter);

// Fallback to SPA index for any non-API route using RegExp (Express v5)
app.get(/^(?!\/api\/|\/events).*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

connectMongo().then(() => {
  app.listen(PORT, () => console.log(`TaskTastic server listening on :${PORT}`));
});

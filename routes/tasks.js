const express = require('express');
const Task = require('../models/Task');
const { randomUUID } = require('crypto');

module.exports = function(broadcast, inMemory) {
  const router = express.Router();

  // Create
  router.post('/', async (req, res) => {
    try {
      const payload = req.body;
      if (inMemory.enabled) {
        const id = randomUUID();
        const doc = { ...payload, _id: id, createdAt: new Date(), updatedAt: new Date(), completed: !!payload.completed };
        inMemory.tasks.set(id, doc);
        broadcast('task:create', doc);
        return res.status(201).json(doc);
      }
      const doc = await Task.create(payload);
      broadcast('task:create', doc);
      res.status(201).json(doc);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Read all
  router.get('/', async (_req, res) => {
    try {
      if (inMemory.enabled) {
        const all = Array.from(inMemory.tasks.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        return res.json(all);
      }
      const all = await Task.find().sort({ createdAt: -1 });
      res.json(all);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Read one
  router.get('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      if (inMemory.enabled) {
        const doc = inMemory.tasks.get(id);
        if (!doc) return res.status(404).json({ error: 'Not found' });
        return res.json(doc);
      }
      const doc = await Task.findById(id);
      if (!doc) return res.status(404).json({ error: 'Not found' });
      res.json(doc);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Update
  router.put('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const payload = req.body;
      if (inMemory.enabled) {
        const prev = inMemory.tasks.get(id);
        if (!prev) return res.status(404).json({ error: 'Not found' });
        const next = { ...prev, ...payload, updatedAt: new Date() };
        inMemory.tasks.set(id, next);
        broadcast('task:update', next);
        return res.json(next);
      }
      const doc = await Task.findByIdAndUpdate(id, payload, { new: true });
      if (!doc) return res.status(404).json({ error: 'Not found' });
      broadcast('task:update', doc);
      res.json(doc);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Delete
  router.delete('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      if (inMemory.enabled) {
        const existed = inMemory.tasks.delete(id);
        if (!existed) return res.status(404).json({ error: 'Not found' });
        broadcast('task:delete', { _id: id });
        return res.json({ ok: true });
      }
      const doc = await Task.findByIdAndDelete(id);
      if (!doc) return res.status(404).json({ error: 'Not found' });
      broadcast('task:delete', { _id: id });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
};

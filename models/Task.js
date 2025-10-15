const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    deadline: { type: Date },
    completed: { type: Boolean, default: false },
    createdBy: { type: String, default: 'guest' },
    color: { type: String, default: '#ffd54f' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Task || mongoose.model('Task', TaskSchema);

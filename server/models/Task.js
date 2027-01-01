const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    owner: { type: String, default: '', trim: true },
    due: { type: String, default: '' }, // "2027-01-15" or empty
    priority: { type: String, enum: ['Low', 'Normal', 'High'], default: 'Normal' },
    status: { type: String, enum: ['To do', 'Doing', 'Done'], default: 'To do' },
    // Filled in when a task in "Doing" changes hands
    transfer: { type: { from: String, to: String }, default: null },
  },
  { timestamps: true }
);

// The React app uses "id", but MongoDB uses "_id", so rename it in responses
taskSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Task', taskSchema);

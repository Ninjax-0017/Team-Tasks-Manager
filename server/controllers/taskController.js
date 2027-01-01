const Task = require('../models/Task');

// GET /api/tasks
const getTasks = async (req, res) => {
  try {
    const tasks = await Task.find().sort({ createdAt: 1 });
    res.status(200).json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// POST /api/tasks
const createTask = async (req, res) => {
  try {
    const { title, owner, due, priority } = req.body;
    const task = await Task.create({ title, owner, due, priority });
    res.status(201).json(task);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// PATCH /api/tasks/:id  (change status or assignee)
const updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const { status, owner } = req.body;

    if (owner !== undefined && owner.trim() !== task.owner) {
      if (task.status === 'Done') {
        return res.status(400).json({ message: 'Done tasks cannot be reassigned' });
      }
      // Remember the handover only if someone was already working on it
      task.transfer = task.status === 'Doing' ? { from: task.owner, to: owner.trim() } : null;
      task.owner = owner;
    }

    if (status !== undefined) task.status = status;

    await task.save(); // save() checks the schema rules
    res.status(200).json(task);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// DELETE /api/tasks/:id
const deleteTask = async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }
    res.status(200).json({ message: 'Task deleted' });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = { getTasks, createTask, updateTask, deleteTask };

require('dotenv').config(); // read the .env file
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const taskRoutes = require('./routes/taskRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// changed CORS call
app.use(cors({ origin: process.env.CLIENT_URL })); // allow the React app to call us
app.use(express.json()); // lets us read req.body
app.use('/api/tasks', taskRoutes);

// Connect to the database first, then start the server
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});

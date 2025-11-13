const express = require('express');
const app = express();
const cors = require('cors');
require('dotenv').config();
const mongoose = require('mongoose');
const bodyParser = require('body-parser');

app.use(cors());
app.use(express.static('public'));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

// Connect to MongoDB
const mongoUri =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/exercisetracker';
mongoose
  .connect(mongoUri, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.log('MongoDB connection error:', err));

// Schemas
const exerciseSchema = new mongoose.Schema({
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  date: { type: Date, required: true },
});

const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
  log: [exerciseSchema],
});

const User = mongoose.model('User', userSchema);

// Root route
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html');
});

// ===========================
// POST/api/users - Create user
// ===========================
app.post('/api/users', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username)
      return res.status(400).json({ error: 'Username is required' });

    const user = new User({ username });
    await user.save();

    res.json({ username: user.username, _id: user._id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ===========================
// GET/api/users - Get all users
// ===========================
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({}, 'username _id').lean();
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ===========================
// POST/api/users/:_id/exercises - Add exercise
// ===========================
app.post('/api/users/:_id/exercises', async (req, res) => {
  try {
    const { description, duration, date } = req.body;
    const user = await User.findById(req.params._id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const exerciseDate = date ? new Date(date) : new Date();
    if (exerciseDate.toString() === 'Invalid Date')
      return res.status(400).json({ error: 'Invalid date format' });

    const exercise = {
      description,
      duration: Number(duration),
      date: exerciseDate,
    };

    user.log.push(exercise);
    await user.save();

    res.json({
      username: user.username,
      description: exercise.description,
      duration: exercise.duration,
      date: exercise.date.toDateString(),
      _id: user._id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ===========================
// GET/api/users/:_id/logs - Get user logs
// ===========================
app.get('/api/users/:_id/logs', async (req, res) => {
  try {
    const { from, to, limit } = req.query;
    const user = await User.findById(req.params._id).lean();
    if (!user) return res.status(404).json({ error: 'User not found' });

    let log = user.log || [];

    // Filter by date range
    if (from || to) {
      let fromDate = from ? new Date(from) : new Date(0);
      let toDate = to ? new Date(to) : new Date();

      if (
        fromDate.toString() !== 'Invalid Date' &&
        toDate.toString() !== 'Invalid Date'
      ) {
        log = log.filter(
          (e) => new Date(e.date) >= fromDate && new Date(e.date) <= toDate
        );
      }
    }

    // Limit results
    if (limit) {
      log = log.slice(0, parseInt(limit));
    }

    const formattedLog = log.map((e) => ({
      description: e.description,
      duration: e.duration,
      date: new Date(e.date).toDateString(),
    }));

    res.json({
      username: user.username,
      count: log.length,
      _id: user._id.toString(),
      log: formattedLog,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Start the server
const listener = app.listen(process.env.PORT || 3000, () => {
  console.log('Your app is listening on port ' + listener.address().port);
});

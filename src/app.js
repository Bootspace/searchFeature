require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const cors = require('cors');
const logger = require('./utils/logger');
const searchRouter = require('./routes/search');
const elastic = require('./services/elastic.service');

const app = express();
app.use(express.json());
app.use(cors());
app.use(morgan('dev'));

app.use('/search', searchRouter);

const PORT = process.env.PORT || 3000;

async function start() {
  // connect to mongo
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/advSearch');
  logger.info('Connected to MongoDB');

  // ensure ES index exists
  await elastic.ensureIndex();
  logger.info('Ensured Elasticsearch index');

  app.listen(PORT, () => logger.info(`Server started on port ${PORT}`));
}

start().catch(err => {
  logger.error('Failed to start', err);
  process.exit(1);
});

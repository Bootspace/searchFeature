const Queue = require('bull');
const logger = require('../utils/logger');

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const queuePrefix = process.env.BULL_PREFIX || 'advsearch';

const indexQueue = new Queue('indexQueue', { redis: redisUrl, prefix: queuePrefix });

indexQueue.on('error', (err) => logger.error('Index Queue Error', err));
indexQueue.on('failed', (job, err) => logger.warn('Index Job Failed', job.id, err.message));

async function enqueueIndex(product) {
  // product: full product object (or id and fields)
  return indexQueue.add('index:product', { product }, { attempts: 3, backoff: 5000 });
}

async function enqueueDelete(productId) {
  return indexQueue.add('delete:product', { productId }, { attempts: 3 });
}

module.exports = {
  indexQueue,
  enqueueIndex,
  enqueueDelete
};

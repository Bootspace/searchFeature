require('dotenv').config();
const mongoose = require('mongoose');
const { indexQueue } = require('../jobs/indexJobs');
const elastic = require('../services/elastic.service');
const logger = require('../utils/logger');
const Product = require('../models/product.model');

async function run() {
  // connect DB
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/advSearch');
  logger.info('Worker connected to MongoDB');

  // ensure index exists
  await elastic.ensureIndex();

  indexQueue.process('index:product', 5, async (job) => {
    const { product } = job.data;
    // product might be partial; if only id given, fetch full doc
    let doc = product;
    if (!product.title || !product.description) {
      doc = await Product.findById(product._id || product.id).lean();
    }
    if (!doc) throw new Error('Product not found for indexing');
    await elastic.indexProduct(doc);
    logger.info(`Indexed product ${doc._id}`);
    return Promise.resolve();
  });

  indexQueue.process('delete:product', 2, async (job) => {
    const { productId } = job.data;
    await elastic.deleteProduct(productId);
    logger.info(`Deleted product ${productId} from ES`);
    return Promise.resolve();
  });

  indexQueue.on('completed', (job) => {
    logger.info(`Completed job ${job.id} ${job.name}`);
  });

  logger.info('Index worker started and listening for jobs');
}

run().catch(err => {
  logger.error(err);
  process.exit(1);
});

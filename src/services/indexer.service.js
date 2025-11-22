const { enqueueIndex, enqueueDelete } = require('../jobs/indexJobs');

async function indexProductAsync(product) {
  // product should be either full object or at least {_id}
  await enqueueIndex(product);
}

async function deleteProductAsync(productId) {
  await enqueueDelete(productId);
}

module.exports = {
  indexProductAsync,
  deleteProductAsync
};

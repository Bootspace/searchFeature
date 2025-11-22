const express = require('express');
const router = express.Router();
const elastic = require('../services/elastic.service');
const Product = require('../models/product.model');
const indexer = require('../services/indexer.service');
const logger = require('../utils/logger');

// GET /search?q=...&page=1&perPage=20&minPrice=&maxPrice=
router.get('/', async (req, res) => {
  try {
    const q = req.query.q || '';
    const page = parseInt(req.query.page || '1', 10);
    const perPage = parseInt(req.query.perPage || '20', 10);
    const filters = {};
    if (req.query.brand) filters.brand = req.query.brand;
    if (req.query.category) filters.category = req.query.category;
    if (req.query.minPrice) filters.minPrice = Number(req.query.minPrice);
    if (req.query.maxPrice) filters.maxPrice = Number(req.query.maxPrice);

    const esRes = await elastic.search(q, filters, page, perPage);
    const hits = esRes.hits.hits.map(h => ({ id: h._id, score: h._score, ...h._source }));
    res.json({
      total: esRes.hits.total?.value || 0,
      took: esRes.took,
      page,
      perPage,
      results: hits
    });
  } catch (err) {
    logger.error(err);
    res.status(500).json({ error: 'Search failed' });
  }
});

// GET /search/suggest?q=iph
router.get('/suggest', async (req, res) => {
  try {
    const q = req.query.q || '';
    if (!q) return res.json({ suggestions: [] });
    const esRes = await elastic.suggest(q, 8);
    const suggestions = (esRes.hits.hits || []).map(h => ({ id: h._id, title: h._source.title }));
    res.json({ suggestions });
  } catch (err) {
    logger.error(err);
    res.status(500).json({ error: 'Suggest failed' });
  }
});

// POST /search/reindex  (admin protection omitted here — add auth in prod)
router.post('/reindex', async (req, res) => {
  try {
    // Simple full reindex: fetch all products and enqueue indexing
    const cursor = Product.find().cursor();
    let count = 0;
    for await (const prod of cursor) {
      await indexer.indexProductAsync(prod); // enqueue each product
      count++;
    }
    res.json({ status: 'reindex enqueued', enqueued: count });
  } catch (err) {
    logger.error(err);
    res.status(500).json({ error: 'Reindex failed' });
  }
});

module.exports = router;

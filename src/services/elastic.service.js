const { Client } = require('@elastic/elasticsearch');
const logger = require('../utils/logger');
const ES_INDEX = process.env.ELASTIC_INDEX || 'products';

const client = new Client({ node: process.env.ELASTIC_URI || 'http://localhost:9200' });

async function ensureIndex() {
  const exists = await client.indices.exists({ index: ES_INDEX });
  if (!exists) {
    logger.info(`Creating index ${ES_INDEX}`);
    await client.indices.create({
      index: ES_INDEX,
      body: {
        settings: {
          analysis: {
            analyzer: {
              autocomplete_analyzer: {
                tokenizer: 'autocomplete_tokenizer',
                filter: ['lowercase']
              }
            },
            tokenizer: {
              autocomplete_tokenizer: {
                type: 'edge_ngram',
                min_gram: 2,
                max_gram: 20,
                token_chars: ['letter', 'digit']
              }
            }
          }
        },
        mappings: {
          properties: {
            title: { type: 'text', analyzer: 'standard', fields: { autocomplete: { type: 'text', analyzer: 'autocomplete_analyzer', search_analyzer: 'standard' } } },
            description: { type: 'text' },
            brand: { type: 'keyword' },
            category: { type: 'keyword' },
            price: { type: 'double' },
            rating: { type: 'double' },
            sales: { type: 'integer' },
            createdAt: { type: 'date' }
            // optionally add vector fields if using embeddings
          }
        }
      }
    });
  }
}

async function indexProduct(product) {
  await client.index({
    index: ES_INDEX,
    id: product._id.toString(),
    body: {
      title: product.title,
      description: product.description,
      brand: product.brand,
      category: product.category,
      attributes: product.attributes,
      price: product.price,
      rating: product.rating,
      sales: product.sales,
      createdAt: product.createdAt
    },
    refresh: false 
  });
}

async function deleteProduct(productId) {
  await client.delete({
    index: ES_INDEX,
    id: productId.toString(),
    ignore_unavailable: true
  });
}

async function search(query, filters = {}, page = 1, perPage = 20, sort = null) {
  const from = (page - 1) * perPage;
  const must = [];
  const should = [];

  if (query) {
    should.push(
      { match_phrase: { title: { query, boost: 4 } } },
      { match: { title: { query, fuzziness: 'AUTO', boost: 2 } } },
      { match: { description: { query, fuzziness: 'AUTO' } } }
    );
  }

  // Filters
  const filterClauses = [];
  if (filters.brand) filterClauses.push({ term: { brand: filters.brand } });
  if (filters.category) filterClauses.push({ term: { category: filters.category } });
  if (filters.minPrice || filters.maxPrice) {
    const range = {};
    if (filters.minPrice) range.gte = filters.minPrice;
    if (filters.maxPrice) range.lte = filters.maxPrice;
    filterClauses.push({ range: { price: range } });
  }

  const body = {
    from,
    size: perPage,
    query: {
      bool: {
        must,
        should,
        filter: filterClauses,
        minimum_should_match: should.length > 0 ? 1 : 0
      }
    },
    sort: []
  };

  // basic ranking: text relevance + sales + rating
  body.sort = [
    ...(sort ? [sort] : []),
    { _score: { order: 'desc' } },
    { sales: { order: 'desc' } },
    { rating: { order: 'desc' } }
  ];

  const res = await client.search({ index: ES_INDEX, ...body });
  return res;
}

async function suggest(prefix, size = 8) {
  const body = {
    size,
    query: {
      multi_match: {
        query: prefix,
        type: 'bool_prefix',
        fields: ['title.autocomplete', 'title', 'description']
      }
    },
    _source: ['title', 'brand']
  };
  const res = await client.search({ index: ES_INDEX, ...body });
  return res;
}

module.exports = {
  client,
  ensureIndex,
  indexProduct,
  deleteProduct,
  search,
  suggest
};

const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  title: { type: String, required: true, index: true },
  description: String,
  brand: String,
  category: [String],
  attributes: mongoose.Schema.Types.Mixed,
  price: { type: Number, index: true },
  rating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
  sales: { type: Number, default: 0 },
  images: [String],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Product', ProductSchema);

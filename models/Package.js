const mongoose = require('mongoose');

const packageSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Package name is required'],
        unique: true,
        trim: true
    },
    speed: {
        type: String,
        required: [true, 'Speed is required']
    },
    speedValue: {
        type: Number,
        required: true
    },
    price: {
        type: Number,
        required: [true, 'Price is required'],
        min: 0
    },
    description: {
        type: String,
        default: ''
    },
    features: [{
        type: String
    }],
    category: {
        type: String,
        enum: ['home', 'business', 'enterprise'],
        default: 'home'
    },
    color: {
        type: String,
        default: '#3B82F6'
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isFeatured: {
        type: Boolean,
        default: false
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin'
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Package', packageSchema);

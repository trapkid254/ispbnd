const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
    requestId: {
        type: String,
        unique: true
    },
    fullname: {
        type: String,
        required: [true, 'Full name is required'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        lowercase: true,
        trim: true
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        trim: true
    },
    alternativePhone: { type: String, trim: true },
    idNumber: { type: String, trim: true },
    county: {
        type: String,
        required: [true, 'County is required'],
        trim: true
    },
    subCounty: { type: String, trim: true },
    area: { type: String, trim: true },
    address: { type: String, trim: true },
    landmark: { type: String, trim: true },
    packageId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Package',
        required: [true, 'Package is required']
    },
    status: {
        type: String,
        enum: ['pending', 'reviewing', 'approved', 'scheduled', 'installed', 'completed', 'cancelled', 'on_hold'],
        default: 'pending'
    },
    priority: {
        type: String,
        enum: ['low', 'normal', 'high', 'urgent'],
        default: 'normal'
    },
    scheduledDate: { type: Date },
    assignedTechnician: { type: String, trim: true },
    installationNotes: { type: String },
    notes: [{
        content: String,
        addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
        timestamp: { type: Date, default: Date.now }
    }],
    statusHistory: [{
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
        notes: String,
        timestamp: { type: Date, default: Date.now }
    }],
    source: {
        type: String,
        enum: ['website', 'phone', 'walk_in', 'referral', 'agent'],
        default: 'website'
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// Auto-generate requestId
requestSchema.pre('save', async function (next) {
    if (!this.requestId) {
        const count = await mongoose.model('Request').countDocuments();
        const year = new Date().getFullYear();
        this.requestId = `LNF-${year}-${String(count + 1).padStart(4, '0')}`;
    }
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('Request', requestSchema);

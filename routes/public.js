const express = require('express');
const router = express.Router();
const Package = require('../models/Package');
const Request = require('../models/Request');

// GET /api/packages - public
router.get('/', async (req, res) => {
    try {
        const { category } = req.query;
        const query = { isActive: true };
        if (category) query.category = category;
        const packages = await Package.find(query).sort({ price: 1 });
        res.json({ success: true, data: packages });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch packages' });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const pkg = await Package.findById(req.params.id);
        if (!pkg || !pkg.isActive) return res.status(404).json({ success: false, error: 'Package not found' });
        res.json({ success: true, data: pkg });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch package' });
    }
});

// POST /api/requests - public
router.post('/', async (req, res) => {
    try {
        const request = new Request(req.body);
        await request.save();
        const populated = await Request.findById(request._id).populate('packageId', 'name speed price');
        res.status(201).json({
            success: true,
            message: 'Connection request submitted successfully! Our team will contact you within 24 hours.',
            data: { requestId: request.requestId, status: request.status }
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map(e => e.message);
            return res.status(400).json({ success: false, error: errors.join(', ') });
        }
        res.status(500).json({ success: false, error: 'Failed to submit request' });
    }
});

router.get('/track/:requestId', async (req, res) => {
    try {
        const request = await Request.findOne({ requestId: req.params.requestId })
            .populate('packageId', 'name speed price')
            .select('-notes -statusHistory');
        if (!request) return res.status(404).json({ success: false, error: 'Request not found. Check your request ID.' });
        res.json({ success: true, data: request });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to track request' });
    }
});

module.exports = router;

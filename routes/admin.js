const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Package = require('../models/Package');
const Request = require('../models/Request');
const { protect, authorize, generateToken } = require('../middleware/auth');

// POST /api/admin/login
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ success: false, error: 'Please provide username and password' });
        }

        let admin = await Admin.findOne({
            $or: [
                { username: username },
                { email: username.toLowerCase() }
            ]
        }).select('+password');

        // Auto-create admin on first run
        if (!admin) {
            const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Linknetfiber@2026', 12);
            admin = await Admin.create({
                name: 'Linknet Administrator',
                username: process.env.ADMIN_USERNAME || 'Linknet.admin',
                email: process.env.ADMIN_EMAIL || 'admin@linknetfiber.co.ke',
                password: hash,
                role: 'super_admin',
                status: 'active'
            });
            // Re-fetch with password
            admin = await Admin.findById(admin._id).select('+password');
        }

        if (admin.isLocked) {
            const lockMins = Math.ceil((admin.lockUntil - Date.now()) / 60000);
            return res.status(423).json({ success: false, error: `Account locked. Try again in ${lockMins} minutes.` });
        }

        const isMatch = await admin.comparePassword(password);
        if (!isMatch) {
            await admin.incrementLoginAttempts();
            return res.status(401).json({ success: false, error: 'Invalid username or password' });
        }

        if (admin.status !== 'active') {
            return res.status(403).json({ success: false, error: 'Account is inactive or suspended' });
        }

        await admin.resetLoginAttempts();
        const token = generateToken(admin._id);

        res.json({
            success: true,
            message: 'Login successful',
            token,
            admin: {
                id: admin._id,
                name: admin.name,
                username: admin.username,
                email: admin.email,
                role: admin.role
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, error: 'Server error during login' });
    }
});

router.post('/logout', (req, res) => {
    res.json({ success: true, message: 'Logged out successfully' });
});

// All routes below require auth
router.use(protect);

router.get('/verify', (req, res) => {
    res.json({ success: true, admin: req.admin });
});

// GET /api/admin/dashboard/stats
router.get('/dashboard/stats', async (req, res) => {
    try {
        const totalRequests = await Request.countDocuments();
        const pendingRequests = await Request.countDocuments({ status: 'pending' });
        const completedRequests = await Request.countDocuments({ status: 'completed' });
        const installedRequests = await Request.countDocuments({ status: 'installed' });
        const activePackages = await Package.countDocuments({ isActive: true });

        const recentRequests = await Request.find()
            .sort({ createdAt: -1 })
            .limit(8)
            .populate('packageId', 'name price color');

        const requestsByCounty = await Request.aggregate([
            { $group: { _id: '$county', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 }
        ]);

        const requestsByStatus = await Request.aggregate([
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]);

        const revenue = await Request.aggregate([
            { $match: { status: { $in: ['completed', 'installed'] } } },
            { $lookup: { from: 'packages', localField: 'packageId', foreignField: '_id', as: 'package' } },
            { $unwind: { path: '$package', preserveNullAndEmptyArrays: true } },
            { $group: { _id: null, total: { $sum: '$package.price' } } }
        ]);

        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        const monthlyTrends = await Request.aggregate([
            { $match: { createdAt: { $gte: sixMonthsAgo } } },
            { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
            { $sort: { '_id.year': 1, '_id.month': 1 } }
        ]);

        res.json({
            success: true,
            stats: {
                requests: {
                    total: totalRequests,
                    pending: pendingRequests,
                    completed: completedRequests,
                    installed: installedRequests,
                    completionRate: totalRequests ? (((completedRequests + installedRequests) / totalRequests) * 100).toFixed(1) : 0
                },
                packages: { active: activePackages },
                revenue: { total: revenue[0]?.total || 0 },
                recentRequests,
                requestsByCounty,
                requestsByStatus,
                monthlyTrends
            }
        });
    } catch (error) {
        console.error('Dashboard stats error:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch dashboard statistics' });
    }
});

// GET /api/admin/requests
router.get('/requests', async (req, res) => {
    try {
        const { status, county, search, startDate, endDate, page = 1, limit = 20, sort = '-createdAt' } = req.query;
        const query = {};
        if (status) query.status = status;
        if (county) query.county = county;
        if (search) {
            query.$or = [
                { fullname: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { phone: { $regex: search, $options: 'i' } },
                { requestId: { $regex: search, $options: 'i' } }
            ];
        }
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const requests = await Request.find(query)
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit))
            .populate('packageId', 'name speed price color');
        const total = await Request.countDocuments(query);

        res.json({
            success: true,
            data: requests,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch requests' });
    }
});

router.get('/requests/:id', async (req, res) => {
    try {
        const request = await Request.findById(req.params.id)
            .populate('packageId')
            .populate('statusHistory.changedBy', 'name username');
        if (!request) return res.status(404).json({ success: false, error: 'Request not found' });
        res.json({ success: true, data: request });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch request' });
    }
});

router.put('/requests/:id', async (req, res) => {
    try {
        const { status, notes, scheduledDate, assignedTechnician, priority } = req.body;
        const request = await Request.findById(req.params.id);
        if (!request) return res.status(404).json({ success: false, error: 'Request not found' });

        if (status) {
            request.status = status;
            request.statusHistory.push({
                status,
                changedBy: req.admin._id,
                notes: notes || `Status updated to ${status}`,
                timestamp: Date.now()
            });
        }
        if (scheduledDate) request.scheduledDate = scheduledDate;
        if (assignedTechnician) request.assignedTechnician = assignedTechnician;
        if (priority) request.priority = priority;
        if (notes) request.notes.push({ content: notes, addedBy: req.admin._id, timestamp: Date.now() });

        await request.save();
        res.json({ success: true, message: 'Request updated successfully', data: request });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to update request' });
    }
});

router.delete('/requests/:id', authorize('super_admin'), async (req, res) => {
    try {
        const request = await Request.findByIdAndDelete(req.params.id);
        if (!request) return res.status(404).json({ success: false, error: 'Request not found' });
        res.json({ success: true, message: 'Request deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to delete request' });
    }
});

// Packages
router.post('/packages', authorize('super_admin', 'admin'), async (req, res) => {
    try {
        const pkg = await Package.create({ ...req.body, createdBy: req.admin._id });
        res.status(201).json({ success: true, message: 'Package created', data: pkg });
    } catch (error) {
        if (error.code === 11000) return res.status(400).json({ success: false, error: 'Package name already exists' });
        res.status(500).json({ success: false, error: 'Failed to create package' });
    }
});

router.put('/packages/:id', authorize('super_admin', 'admin'), async (req, res) => {
    try {
        const pkg = await Package.findByIdAndUpdate(req.params.id, { ...req.body, updatedAt: Date.now() }, { new: true, runValidators: true });
        if (!pkg) return res.status(404).json({ success: false, error: 'Package not found' });
        res.json({ success: true, message: 'Package updated', data: pkg });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to update package' });
    }
});

router.delete('/packages/:id', authorize('super_admin'), async (req, res) => {
    try {
        const requestsCount = await Request.countDocuments({ packageId: req.params.id });
        if (requestsCount > 0) {
            const pkg = await Package.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
            return res.json({ success: true, message: 'Package deactivated (has associated requests)', data: pkg });
        }
        const pkg = await Package.findByIdAndDelete(req.params.id);
        if (!pkg) return res.status(404).json({ success: false, error: 'Package not found' });
        res.json({ success: true, message: 'Package deleted' });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to delete package' });
    }
});

// Admin management
router.get('/admins', authorize('super_admin'), async (req, res) => {
    try {
        const admins = await Admin.find().select('-password -loginAttempts');
        res.json({ success: true, data: admins });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch admins' });
    }
});

router.post('/admins', authorize('super_admin'), async (req, res) => {
    try {
        const { email, password, name, username, role, permissions } = req.body;
        const hash = await bcrypt.hash(password, 12);
        const admin = await Admin.create({ email, password: hash, name, username, role, permissions });
        res.status(201).json({ success: true, message: 'Admin created', data: { id: admin._id, name: admin.name, email: admin.email, role: admin.role } });
    } catch (error) {
        if (error.code === 11000) return res.status(400).json({ success: false, error: 'Email or username already exists' });
        res.status(500).json({ success: false, error: 'Failed to create admin' });
    }
});

router.put('/profile', async (req, res) => {
    try {
        const { name, email, currentPassword, newPassword } = req.body;
        const admin = await Admin.findById(req.admin._id).select('+password');
        if (name) admin.name = name;
        if (email) admin.email = email;
        if (newPassword) {
            if (!currentPassword) return res.status(400).json({ success: false, error: 'Current password required' });
            const match = await admin.comparePassword(currentPassword);
            if (!match) return res.status(401).json({ success: false, error: 'Current password incorrect' });
            admin.password = await bcrypt.hash(newPassword, 12);
        }
        await admin.save();
        res.json({ success: true, message: 'Profile updated', data: { id: admin._id, name: admin.name, email: admin.email, role: admin.role } });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to update profile' });
    }
});

module.exports = router;

const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });
};

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ success: false, error: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.admin = await Admin.findById(decoded.id);

        if (!req.admin) {
            return res.status(401).json({ success: false, error: 'Admin not found' });
        }
        if (req.admin.status !== 'active') {
            return res.status(403).json({ success: false, error: 'Account is inactive' });
        }

        next();
    } catch (error) {
        return res.status(401).json({ success: false, error: 'Token invalid or expired' });
    }
};

const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.admin.role)) {
            return res.status(403).json({
                success: false,
                error: `Role '${req.admin.role}' is not authorized for this action`
            });
        }
        next();
    };
};

module.exports = { protect, authorize, generateToken };

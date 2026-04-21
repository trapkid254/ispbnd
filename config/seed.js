require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./db');

const seedDB = async () => {
    await connectDB();

    const Admin = require('../models/Admin');
    const Package = require('../models/Package');

    // Clear existing data
    await Admin.deleteMany({});
    await Package.deleteMany({});

    // Create super admin
    const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Linknetfiber@2026', 12);
    await Admin.create({
        name: 'Linknet Administrator',
        username: process.env.ADMIN_USERNAME || 'Linknet.admin',
        email: process.env.ADMIN_EMAIL || 'admin@linknetfiber.co.ke',
        password: hashedPassword,
        role: 'super_admin',
        status: 'active'
    });
    console.log('✅ Admin created: Linknet.admin');

    // Seed packages
    const packages = [
        {
            name: 'Home Basic',
            speed: '10 Mbps',
            speedValue: 10,
            price: 1500,
            description: 'Perfect for light browsing and streaming.',
            features: ['10 Mbps Download', '5 Mbps Upload', 'Unlimited Data', '24/7 Support'],
            category: 'home',
            isActive: true,
            color: '#3B82F6'
        },
        {
            name: 'Home Standard',
            speed: '20 Mbps',
            speedValue: 20,
            price: 2500,
            description: 'Great for families with multiple devices.',
            features: ['20 Mbps Download', '10 Mbps Upload', 'Unlimited Data', 'Free Router', '24/7 Support'],
            category: 'home',
            isActive: true,
            color: '#10B981',
            isFeatured: true
        },
        {
            name: 'Home Premium',
            speed: '50 Mbps',
            speedValue: 50,
            price: 4500,
            description: 'High-speed for power users and gamers.',
            features: ['50 Mbps Download', '25 Mbps Upload', 'Unlimited Data', 'Free Router', 'Priority Support', 'Static IP'],
            category: 'home',
            isActive: true,
            color: '#8B5CF6'
        },
        {
            name: 'Business Starter',
            speed: '30 Mbps',
            speedValue: 30,
            price: 5000,
            description: 'Reliable connectivity for small businesses.',
            features: ['30 Mbps Download', '15 Mbps Upload', 'Unlimited Data', 'Static IP', 'SLA Support', 'Business Portal'],
            category: 'business',
            isActive: true,
            color: '#F59E0B'
        },
        {
            name: 'Business Pro',
            speed: '100 Mbps',
            speedValue: 100,
            price: 9500,
            description: 'Enterprise-grade speed for growing businesses.',
            features: ['100 Mbps Download', '50 Mbps Upload', 'Unlimited Data', '2 Static IPs', 'Dedicated Support', 'Business Portal', 'Monthly Reports'],
            category: 'business',
            isActive: true,
            color: '#EF4444',
            isFeatured: true
        }
    ];

    await Package.insertMany(packages);
    console.log('✅ Packages seeded:', packages.length);

    console.log('\n🎉 Database seeded successfully!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Admin Username: Linknet.admin');
    console.log('Admin Password: Linknetfiber@2026');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    process.exit(0);
};

seedDB().catch(err => {
    console.error(err);
    process.exit(1);
});

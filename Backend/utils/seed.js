
const mongoose = require('mongoose');
const dotenv = require('dotenv');

const User = require('../models/User');
const Product = require('../models/Product');
const Feedback = require('../models/Feedback');

dotenv.config();

const seedDatabase = async () => {
  try {
    const mongoUri =
      process.env.MONGO_URI ||
      'mongodb://127.0.0.1:27017/ai_feedback_analyzer';

    await mongoose.connect(mongoUri);

    console.log('MongoDB connected successfully.');

    const adminEmail =
      process.env.SEED_ADMIN_EMAIL || 'admin@example.com';

    const adminPassword = process.env.SEED_ADMIN_PASSWORD;

    const userEmail =
      process.env.SEED_USER_EMAIL || 'user@example.com';

    const userPassword = process.env.SEED_USER_PASSWORD;

    if (!adminPassword || !userPassword) {
      throw new Error(
        'Please set SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD in Backend/.env before running seed.'
      );
    }

    // -------------------------------
    // CREATE OR UPDATE ADMIN ACCOUNT
    // -------------------------------

    let admin = await User.findOne({ email: adminEmail });

    if (!admin) {
      admin = await User.create({
        name: process.env.SEED_ADMIN_NAME || 'Admin User',
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
      });

      console.log('Admin account created successfully.');

    } else if (admin.role !== 'admin') {
      admin.role = 'admin';

      await admin.save();

      console.log('Existing user promoted to Admin successfully.');

    } else {
      console.log('Admin account already exists.');
    }

    // -------------------------------
    // CREATE DEMO CUSTOMER ACCOUNT
    // -------------------------------

    let customer = await User.findOne({ email: userEmail });

    if (!customer) {
      customer = await User.create({
        name: process.env.SEED_USER_NAME || 'Demo Customer',
        email: userEmail,
        password: userPassword,
        role: 'user',
      });

      console.log('Demo customer account created successfully.');

    } else {
      console.log('Demo customer account already exists.');
    }

    // -------------------------------
    // CREATE SAMPLE PRODUCTS
    // -------------------------------

    const productCount = await Product.countDocuments();

    let products = [];

    if (productCount === 0) {
      products = await Product.insertMany([
        {
          name: 'PulseWatch Pro',
          category: 'Wearables',
          description:
            'Smart fitness watch with heart-rate and sleep tracking.',
          createdBy: admin._id,
        },
        {
          name: 'CloudNote Workspace',
          category: 'SaaS',
          description:
            'Collaborative cloud note-taking and team knowledge base.',
          createdBy: admin._id,
        },
        {
          name: 'AeroSound Headphones',
          category: 'Audio',
          description:
            'Wireless active noise-canceling over-ear headphones.',
          createdBy: admin._id,
        },
      ]);

      console.log('Sample products created successfully.');

    } else {
      products = await Product.find().limit(3);

      console.log('Existing products found.');
    }

    // -------------------------------
    // CREATE SAMPLE FEEDBACK
    // -------------------------------

    const feedbackCount = await Feedback.countDocuments();

    if (feedbackCount === 0 && products.length >= 3) {
      await Feedback.insertMany([
        {
          userId: customer._id,
          productId: products[0]._id,
          feedbackText:
            'Battery life lasts nearly a full week and step tracking is super accurate. Really happy with this watch!',
          rating: 5,
          sentiment: 'Positive',
          mainIssue: 'Strong battery life and accuracy',
          keywords: ['battery', 'accurate', 'fitness'],
          aiSummary:
            'Customer praises long battery life and accurate fitness tracking.',
          analysisStatus: 'completed',
        },
        {
          userId: customer._id,
          productId: products[1]._id,
          feedbackText:
            'The web app crashes occasionally when exporting large PDFs, and mobile sync feels slow.',
          rating: 2,
          sentiment: 'Negative',
          mainIssue: 'PDF export crash and slow mobile sync',
          keywords: ['crash', 'pdf', 'sync', 'slow'],
          aiSummary:
            'User reports crashes during large PDF exports and slow mobile syncing.',
          analysisStatus: 'completed',
        },
        {
          userId: admin._id,
          productId: products[2]._id,
          feedbackText:
            'Noise cancellation works well on flights, though delivery arrived two days late and packaging was dented.',
          rating: 3,
          sentiment: 'Neutral',
          mainIssue: 'Delayed delivery and dented packaging',
          keywords: [
            'delivery',
            'packaging',
            'noise cancellation',
          ],
          aiSummary:
            'Good audio noise cancellation, offset by late delivery and damaged box.',
          analysisStatus: 'completed',
        },
      ]);

      console.log('Sample feedback created successfully.');

    } else {
      console.log('Feedback already exists or products are insufficient.');
    }

    console.log('\nDatabase seeded successfully!');

  } catch (error) {
    console.error('Seeding failed:', error.message);

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
};

seedDatabase();

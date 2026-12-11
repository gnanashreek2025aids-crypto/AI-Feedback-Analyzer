const request = require('supertest');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const app = require('../app');
const config = require('../config/env');
const User = require('../models/User');
const Product = require('../models/Product');
const { connectTestDB, clearTestDB, closeTestDB } = require('./setup');

jest.mock('axios');
jest.setTimeout(120000);

const makeToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, { expiresIn: '1d' });

const mockGeminiSentimentResponse = (sentiment, mainIssue, keywords, summary) => ({
  data: {
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                sentiment,
                mainIssue,
                keywords,
                summary,
              }),
            },
          ],
        },
      },
    ],
  },
});

beforeAll(async () => {
  config.llmProvider = 'gemini';
  config.geminiApiKey = 'mock-test-gemini-key';
  await connectTestDB();
});

afterEach(async () => {
  jest.clearAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

describe('Feedback, Products, AI & Authorization APIs', () => {
  const seedUsersAndProduct = async () => {
    const admin = await User.create({
      name: 'Admin Tester',
      email: 'admin@test.com',
      password: 'Password123!',
      role: 'admin',
    });
    const userA = await User.create({
      name: 'User One',
      email: 'user1@test.com',
      password: 'Password123!',
      role: 'user',
    });
    const userB = await User.create({
      name: 'User Two',
      email: 'user2@test.com',
      password: 'Password123!',
      role: 'user',
    });

    const product = await Product.create({
      name: 'Smart Lamp X1',
      category: 'Home Tech',
      description: 'Wi-Fi connected smart desk lamp',
      createdBy: admin._id,
    });

    return {
      admin,
      userA,
      userB,
      product,
      adminToken: makeToken(admin),
      userAToken: makeToken(userA),
      userBToken: makeToken(userB),
    };
  };

  test('Unauthorized requests without token return 401', async () => {
    const [fbRes, prodRes, analyticsRes, aiRes] = await Promise.all([
      request(app).get('/api/feedback'),
      request(app).get('/api/products'),
      request(app).get('/api/analytics'),
      request(app).get('/api/ai/summary'),
    ]);

    expect(fbRes.status).toBe(401);
    expect(prodRes.status).toBe(401);
    expect(analyticsRes.status).toBe(401);
    expect(aiRes.status).toBe(401);
  });

  test('Non-admin users cannot create products (403), while admins can (201)', async () => {
    const { userAToken, adminToken } = await seedUsersAndProduct();

    const forbiddenRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Blocked Product', category: 'Audio' });

    expect(forbiddenRes.status).toBe(403);

    const createdRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Pro Speaker', category: 'Audio', description: 'Hi-Fi Bluetooth speaker' });

    expect(createdRes.status).toBe(201);
    expect(createdRes.body.product.name).toBe('Pro Speaker');
  });

  test('Feedback creation runs mocked AI classification and stores result', async () => {
    const { userAToken, product } = await seedUsersAndProduct();

    axios.post.mockResolvedValueOnce(
      mockGeminiSentimentResponse(
        'Positive',
        'Bright adjustable lighting',
        ['lighting', 'wifi', 'setup'],
        'Customer loves the brightness control and easy Wi-Fi setup.'
      )
    );

    const res = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: product._id.toString(),
        rating: 5,
        feedbackText: 'Setup took two minutes and the warm dimming mode is fantastic!',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.feedback.sentiment).toBe('Positive');
    expect(res.body.feedback.mainIssue).toBe('Bright adjustable lighting');
    expect(res.body.feedback.keywords).toEqual(['lighting', 'wifi', 'setup']);
    expect(res.body.feedback.analysisStatus).toBe('completed');
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  test('Feedback creation rejects invalid inputs with 400', async () => {
    const { userAToken, product } = await seedUsersAndProduct();

    const res = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: product._id.toString(),
        rating: 9,
        feedbackText: 'Hi',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(axios.post).not.toHaveBeenCalled();
  });

  test('Feedback retrieval supports search, filtering, and pagination', async () => {
    const { userAToken, admin, product } = await seedUsersAndProduct();
    const otherProduct = await Product.create({
      name: 'Cloud Backup',
      category: 'Software',
      description: 'Encrypted cloud storage',
      createdBy: admin._id,
    });

    axios.post
      .mockResolvedValueOnce(
        mockGeminiSentimentResponse('Positive', 'Fast sync', ['sync'], 'Positive sync experience.')
      )
      .mockResolvedValueOnce(
        mockGeminiSentimentResponse('Negative', 'Late delivery', ['delivery'], 'Package arrived late.')
      );

    await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: otherProduct._id.toString(),
        rating: 5,
        feedbackText: 'Cloud sync is super fast across all devices.',
      });

    await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: product._id.toString(),
        rating: 2,
        feedbackText: 'Delivery arrived four days late and box was torn.',
      });

    const filteredRes = await request(app)
      .get('/api/feedback?sentiment=Negative&category=Home%20Tech&search=Delivery&page=1&limit=5')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.feedback).toHaveLength(1);
    expect(filteredRes.body.feedback[0].sentiment).toBe('Negative');
    expect(filteredRes.body.pagination.total).toBe(1);
  });

  test('Feedback ownership authorization prevents editing/deleting others feedback except admins', async () => {
    const { userAToken, userBToken, adminToken, product } = await seedUsersAndProduct();

    axios.post.mockResolvedValue(
      mockGeminiSentimentResponse('Neutral', 'Average build', ['build'], 'Build quality is average.')
    );

    const createRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: product._id.toString(),
        rating: 3,
        feedbackText: 'The lamp works fine but the plastic base feels lightweight.',
      });

    const feedbackId = createRes.body.feedback._id;

    // User B cannot update User A's feedback
    const forbiddenEdit = await request(app)
      .put(`/api/feedback/${feedbackId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ feedbackText: 'Trying to overwrite someone else feedback' });
    expect(forbiddenEdit.status).toBe(403);

    // User B cannot delete User A's feedback
    const forbiddenDelete = await request(app)
      .delete(`/api/feedback/${feedbackId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(forbiddenDelete.status).toBe(403);

    // Owner (User A) can edit
    const ownerEdit = await request(app)
      .put(`/api/feedback/${feedbackId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ feedbackText: 'Updated feedback: actually works really well on my desk.', rating: 4 });
    expect(ownerEdit.status).toBe(200);
    expect(ownerEdit.body.feedback.rating).toBe(4);

    // Admin can delete any feedback
    const adminDelete = await request(app)
      .delete(`/api/feedback/${feedbackId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDelete.status).toBe(200);
  });

  test('AI service failure saves feedback as pending and supports retrying analysis', async () => {
    const { userAToken, product } = await seedUsersAndProduct();

    // Simulate LLM API network outage
    axios.post.mockRejectedValueOnce(new Error('LLM API timeout'));

    const createRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: product._id.toString(),
        rating: 2,
        feedbackText: 'Power button stopped responding after one week of use.',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.feedback.analysisStatus).toBe('pending');
    expect(createRes.body.feedback.sentiment).toBe('Pending');

    const feedbackId = createRes.body.feedback._id;

    // Retry when AI recovers
    axios.post.mockResolvedValueOnce(
      mockGeminiSentimentResponse(
        'Negative',
        'Power button hardware failure',
        ['power button', 'hardware'],
        'Customer reports unresponsive power button after one week.'
      )
    );

    const retryRes = await request(app)
      .post('/api/ai/analyze')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ feedbackId });

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.feedback.analysisStatus).toBe('completed');
    expect(retryRes.body.feedback.sentiment).toBe('Negative');
    expect(retryRes.body.feedback.mainIssue).toBe('Power button hardware failure');
  });

  test('Analytics and AI summary endpoints work cleanly without Redis or live AI', async () => {
    const { userAToken, product } = await seedUsersAndProduct();

    axios.post.mockResolvedValueOnce(
      mockGeminiSentimentResponse('Positive', 'Great design', ['design'], 'Very sleek lamp.')
    );

    await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        productId: product._id.toString(),
        rating: 5,
        feedbackText: 'Sleek design and easy controls on the base.',
      });

    // Simulate LLM failure on summary to verify graceful fallback summary
    axios.post.mockRejectedValueOnce(new Error('Rate limit'));

    const [analyticsRes, summaryRes] = await Promise.all([
      request(app).get('/api/analytics').set('Authorization', `Bearer ${userAToken}`),
      request(app).get('/api/ai/summary').set('Authorization', `Bearer ${userAToken}`),
    ]);

    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalFeedback).toBe(1);
    expect(analyticsRes.body.summary.positiveFeedback).toBe(1);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.aiFallbackUsed).toBe(true);
    expect(summaryRes.body.summary.overallSentimentAnalysis).toContain('1 feedback');
  });
});

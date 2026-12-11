const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const { connectTestDB, clearTestDB, closeTestDB } = require('./setup');

jest.setTimeout(120000);

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

describe('Authentication API (/api/auth)', () => {
  test('Successful registration returns 201, token, and hashed password in DB', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
      role: 'admin', // Should be ignored; public registration always assigns 'user'
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'alice@example.com' }).select('+password');
    expect(dbUser.password).not.toBe('Password123!');
  });

  test('Registration fails with invalid inputs (400)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });

  test('Successful login returns 200 and valid JWT', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'SecretPass99',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'SecretPass99',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.token).toBeTruthy();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('bob@example.com');
  });

  test('Invalid login credentials return 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'SecretPass99',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.token).toBeUndefined();
  });

  test('Unauthorized requests to protected routes return 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

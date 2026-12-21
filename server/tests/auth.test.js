import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../app.js'
import { User } from '../models/User.js'

// Set a test-only secret before running auth routes (never hardcoded in app code).
process.env.JWT_SECRET = 'test-only-jwt-secret-key-for-vitest'

const app = createApp()

// Simple in-memory fake backing store so real Express, bcrypt, JWT, and middleware run
// without requiring a live MongoDB Atlas URI in CI/local unit test runs.
const users = new Map()
let idCounter = 1

const makeUserDoc = (data) => {
  const doc = {
    _id: { toString: () => data._id },
    name: data.name,
    email: data.email,
    passwordHash: data.passwordHash,
    role: data.role || 'fan',
    createdAt: data.createdAt || new Date(),
    toSafeJSON() {
      return {
        id: data._id,
        name: this.name,
        email: this.email,
        role: this.role,
        createdAt: this.createdAt,
      }
    },
  }
  return doc
}

describe('Day 1 — Health & Authentication API', () => {
  beforeEach(() => {
    users.clear()
    idCounter = 1
    vi.restoreAllMocks()

    vi.spyOn(User, 'findOne').mockImplementation((query) => {
      const found = users.get(query.email)
      const doc = found ? makeUserDoc(found) : null
      return {
        select: async () => doc,
        then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
      }
    })

    vi.spyOn(User, 'create').mockImplementation(async (data) => {
      if (users.has(data.email)) {
        const err = new Error('Duplicate key')
        err.code = 11000
        err.keyPattern = { email: 1 }
        throw err
      }
      const record = {
        _id: String(idCounter++),
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role || 'fan',
        createdAt: new Date(),
      }
      users.set(record.email, record)
      return makeUserDoc(record)
    })

    vi.spyOn(User, 'findById').mockImplementation(async (id) => {
      for (const record of users.values()) {
        if (record._id === String(id)) {
          return makeUserDoc(record)
        }
      }
      return null
    })
  })

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it('POST /api/auth/signup creates a fan user, hashes password, and returns JWT', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Rohit Sharma',
      email: 'Rohit@Example.com',
      password: 'strongpassword123',
      role: 'admin', // Should be ignored by server!
    })

    expect(res.status).toBe(201)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user).toMatchObject({
      name: 'Rohit Sharma',
      email: 'rohit@example.com',
      role: 'fan',
    })
    expect(res.body.user.passwordHash).toBeUndefined()

    const saved = users.get('rohit@example.com')
    expect(saved.passwordHash).not.toBe('strongpassword123')
  })

  it('POST /api/auth/signup rejects duplicate email with 409', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'password123',
    })

    const res = await request(app).post('/api/auth/signup').send({
      name: 'Second User',
      email: 'dup@example.com',
      password: 'password123',
    })

    expect(res.status).toBe(409)
    expect(res.body.error).toMatch(/already exists/i)
  })

  it('POST /api/auth/signup validates input fields with 400', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    })

    expect(res.status).toBe(400)
    expect(res.body.details.length).toBeGreaterThanOrEqual(3)
  })

  it('POST /api/auth/login succeeds with valid credentials', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'fan@example.com',
      password: 'mypassword',
    })

    const res = await request(app).post('/api/auth/login').send({
      email: 'fan@example.com',
      password: 'mypassword',
    })

    expect(res.status).toBe(200)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.email).toBe('fan@example.com')
    expect(res.body.user.passwordHash).toBeUndefined()
  })

  it('POST /api/auth/login rejects invalid password with 401', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'fan@example.com',
      password: 'mypassword',
    })

    const res = await request(app).post('/api/auth/login').send({
      email: 'fan@example.com',
      password: 'wrongpassword',
    })

    expect(res.status).toBe(401)
    expect(res.body.error).toMatch(/invalid email or password/i)
  })

  it('GET /api/auth/me enforces JWT authentication', async () => {
    const unauth = await request(app).get('/api/auth/me')
    expect(unauth.status).toBe(401)

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
    expect(badToken.status).toBe(401)

    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Auth Fan',
      email: 'authfan@example.com',
      password: 'mypassword',
    })

    const authed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${signupRes.body.token}`)

    expect(authed.status).toBe(200)
    expect(authed.body.user.email).toBe('authfan@example.com')
  })

  it('GET /api/auth/admin-check enforces admin role on the server', async () => {
    const fanSignup = await request(app).post('/api/auth/signup').send({
      name: 'Regular Fan',
      email: 'regular@example.com',
      password: 'mypassword',
    })

    const fanRes = await request(app)
      .get('/api/auth/admin-check')
      .set('Authorization', `Bearer ${fanSignup.body.token}`)
    expect(fanRes.status).toBe(403)

    // Simulate promoting that user to admin in the database
    users.get('regular@example.com').role = 'admin'

    const adminRes = await request(app)
      .get('/api/auth/admin-check')
      .set('Authorization', `Bearer ${fanSignup.body.token}`)
    expect(adminRes.status).toBe(200)
    expect(adminRes.body.role).toBe('admin')
  })
})

import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User } from '../models/User.js'
import { AppError } from '../utils/errors.js'

const SALT_ROUNDS = 10

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET || env.jwtSecret
  if (!secret) {
    throw new AppError('Server authentication secret is not configured.', 500)
  }
  return secret
}

export const signAuthToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: env.jwtExpiresIn }
  )
}

export const verifyAuthToken = (token) => {
  try {
    return jwt.verify(token, getJwtSecret())
  } catch {
    throw new AppError('Invalid or expired authentication token.', 401)
  }
}

export const signupUser = async ({ name, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase()
  const existingUser = await User.findOne({ email: normalizedEmail })

  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409)
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)

  // Public signup always assigns the 'fan' role to prevent privilege escalation.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'fan',
  })

  const token = signAuthToken(user)
  return { token, user: user.toSafeJSON() }
}

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase()
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')

  if (!user) {
    throw new AppError('Invalid email or password.', 401)
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401)
  }

  const token = signAuthToken(user)
  return { token, user: user.toSafeJSON() }
}

export const getUserById = async (userId) => {
  const user = await User.findById(userId)
  if (!user) {
    throw new AppError('User account not found.', 404)
  }
  return user.toSafeJSON()
}

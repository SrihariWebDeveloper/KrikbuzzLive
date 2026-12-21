import { loginUser, signupUser } from '../services/authService.js'

export const signup = async (req, res, next) => {
  try {
    const result = await signupUser({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
    })
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export const login = async (req, res, next) => {
  try {
    const result = await loginUser({
      email: req.body.email,
      password: req.body.password,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export const getCurrentUser = (req, res) => {
  res.status(200).json({ user: req.user })
}

export const getAdminStatus = (req, res) => {
  res.status(200).json({
    ok: true,
    role: req.user.role,
    message: 'Admin access verified.',
  })
}

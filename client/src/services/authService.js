import { api } from './api'

export const authService = {
  async signup({ name, email, password }) {
    const { data } = await api.post('/auth/signup', { name, email, password })
    return data
  },

  async login({ email, password }) {
    const { data } = await api.post('/auth/login', { email, password })
    return data
  },

  async getCurrentUser() {
    const { data } = await api.get('/auth/me')
    return data
  },

  async checkHealth() {
    const { data } = await api.get('/health')
    return data
  },
}

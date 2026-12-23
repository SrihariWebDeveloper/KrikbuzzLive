import { api } from './api'

export const matchService = {
  async getMatches() {
    const { data } = await api.get('/matches')
    return data
  },

  async getMatchBalls(matchId, since = 0) {
    const { data } = await api.get(`/matches/${encodeURIComponent(matchId)}/balls`, {
      params: { since },
    })
    return data
  },

  async simulateMatch(matchId, payload = { action: 'step' }) {
    const { data } = await api.post(
      `/matches/${encodeURIComponent(matchId)}/simulate`,
      payload
    )
    return data
  },

  async getPredictions(matchId) {
    const { data } = await api.get(`/matches/${encodeURIComponent(matchId)}/predictions`)
    return data
  },

  async submitPrediction(matchId, payload) {
    const { data } = await api.post(
      `/matches/${encodeURIComponent(matchId)}/predictions`,
      payload
    )
    return data
  },

  async getLeaderboard(matchId) {
    const { data } = await api.get(`/matches/${encodeURIComponent(matchId)}/leaderboard`)
    return data
  },

  async getChatMessages(matchId, limit = 50) {
    const { data } = await api.get(`/matches/${encodeURIComponent(matchId)}/chat`, {
      params: { limit },
    })
    return data
  },

  async sendChatMessage(matchId, message) {
    const { data } = await api.post(`/matches/${encodeURIComponent(matchId)}/chat`, {
      message,
    })
    return data
  },

  async askMatch(matchId, question) {
    const { data } = await api.post(`/matches/${encodeURIComponent(matchId)}/ask`, {
      question,
    })
    return data
  },
}

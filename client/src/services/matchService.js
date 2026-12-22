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
}

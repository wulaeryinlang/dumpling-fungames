export interface LeaderboardItem {
  name: string
  score: number
  level?: number
  date: string
}

export interface GameStats {
  totalGames: number
  totalScore: number
  highestScore: number
  averageScore: number
  lastPlayedDate: string
}

export const GAME_MODES: Record<string, {
  name: string
  icon: string
  desc: string
}> = {
  classic: {
    name: '经典模式',
    icon: '🎮',
    desc: '无限制畅玩'
  },
  timed: {
    name: '限时模式',
    icon: '⏱️',
    desc: '60秒挑战高分'
  },
  moves: {
    name: '步数模式',
    icon: '👣',
    desc: '30步内得分'
  },
  challenge: {
    name: '挑战模式',
    icon: '🎯',
    desc: '达到目标分数'
  },
  ikun: {
    name: 'ikun模式',
    icon: '🏀',
    desc: '小黑子专属'
  }
}

export const SYMBOLS = ['🍎', '🍊', '🍋', '🍇', '🍓', '🫐']
export const IKUN_SYMBOLS = ['🏀', '🎤', '💊', '🐔', '👑', '🎵']
export const COLORS = ['red', 'orange', 'yellow', 'purple', 'green', 'blue']

const LEADERBOARD_KEY = 'ling_leaderboard_'
const HIGH_SCORE_KEY = 'ling_high_score_'

export function getHighScore(mode: string): number {
  try {
    const key = `${HIGH_SCORE_KEY}${mode}`
    const score = uni.getStorageSync(key)
    return score ? parseInt(score) : 0
  } catch (e) {
    return 0
  }
}

export function getLeaderboard(mode: string): LeaderboardItem[] {
  try {
    const key = `${LEADERBOARD_KEY}${mode}`
    const data = uni.getStorageSync(key)
    if (data) {
      const list: LeaderboardItem[] = JSON.parse(data)
      return list.sort((a, b) => b.score - a.score).slice(0, 20)
    }
  } catch (e) {
    console.error('获取排行榜失败:', e)
  }
  return []
}

export function saveScore(mode: string, playerName: string, score: number, level?: number) {
  try {
    const key = `${LEADERBOARD_KEY}${mode}`
    let list: LeaderboardItem[] = []
    const data = uni.getStorageSync(key)
    if (data) {
      list = JSON.parse(data)
    }
    
    const existingIndex = list.findIndex(item => item.name === playerName && item.level === level)
    if (existingIndex >= 0) {
      if (score > list[existingIndex].score) {
        list[existingIndex].score = score
        list[existingIndex].date = new Date().toLocaleDateString()
      }
    } else {
      list.push({
        name: playerName,
        score,
        level,
        date: new Date().toLocaleDateString()
      })
    }
    
    list.sort((a, b) => b.score - a.score)
    uni.setStorageSync(key, JSON.stringify(list.slice(0, 50)))
    
    const highScoreKey = `${HIGH_SCORE_KEY}${mode}`
    const currentHigh = uni.getStorageSync(highScoreKey) || 0
    if (score > currentHigh) {
      uni.setStorageSync(highScoreKey, score.toString())
    }
  } catch (e) {
    console.error('保存分数失败:', e)
  }
}

export function clearLeaderboard(mode: string) {
  try {
    const key = `${LEADERBOARD_KEY}${mode}`
    uni.removeStorageSync(key)
  } catch (e) {
    console.error('清除排行榜失败:', e)
  }
}

export function getGameStats(mode: string): GameStats {
  const leaderboard = getLeaderboard(mode)
  const playerName = '玩家'
  const playerScores = leaderboard.filter(item => item.name === playerName)
  
  const totalGames = playerScores.length
  const totalScore = playerScores.reduce((sum, item) => sum + item.score, 0)
  const highestScore = playerScores.length > 0 ? Math.max(...playerScores.map(s => s.score)) : 0
  const averageScore = totalGames > 0 ? Math.round(totalScore / totalGames) : 0
  const lastPlayedDate = playerScores.length > 0 ? playerScores[0].date : ''
  
  return {
    totalGames,
    totalScore,
    highestScore,
    averageScore,
    lastPlayedDate
  }
}

<template>
  <view class="leaderboard-container">
    <view class="leaderboard-card">
      <view class="header">
        <button class="back-btn" @tap="goBack">←</button>
        <text class="title">🏆 排行榜</text>
      </view>
      
      <view class="tabs">
        <scroll-view scroll-x class="tabs-scroll">
          <view class="tabs-inner">
            <view
              v-for="(config, mode) in GAME_MODES"
              :key="mode"
              class="tab-item"
              :class="{ active: currentMode === mode }"
              @tap="switchMode(mode)"
            >
              {{ config.icon }} {{ getTabName(mode) }}
            </view>
          </view>
        </scroll-view>
      </view>
      
      <!-- 统计信息 -->
      <view class="stats-panel" v-if="stats.totalGames > 0">
        <view class="stat-item">
          <text class="stat-value">{{ stats.totalGames }}</text>
          <text class="stat-label">总场次</text>
        </view>
        <view class="stat-item">
          <text class="stat-value">{{ stats.highestScore }}</text>
          <text class="stat-label">最高分</text>
        </view>
        <view class="stat-item">
          <text class="stat-value">{{ stats.averageScore }}</text>
          <text class="stat-label">平均分</text>
        </view>
      </view>
      
      <view class="content">
        <view v-if="leaderboard.length === 0" class="empty">
          <text class="empty-icon">🎮</text>
          <text class="empty-text">暂无记录</text>
          <text class="empty-tip">开始游戏来创建你的记录吧！</text>
        </view>
        <view v-else class="list">
          <view
            v-for="(item, index) in leaderboard"
            :key="index"
            class="list-item"
            :class="{
            'gold': index === 0,
            'silver': index === 1,
            'bronze': index === 2
          }"
          >
            <view class="rank-wrapper">
              <text class="rank" v-if="index < 3">{{ getMedal(index) }}</text>
              <text class="rank rank-number" v-else>{{ index + 1 }}</text>
            </view>
            <view class="info">
              <view class="name-row">
                <text class="player-avatar-small">🎮</text>
                <text class="name">{{ item.name }}</text>
              </view>
              <view class="stats-row">
                <text class="score-info">🏆 {{ item.score }}分</text>
                <text class="games-info" v-if="item.gamesPlayed">🎮 {{ item.gamesPlayed }}场</text>
              </view>
              <text class="date-info">{{ formatDate(item.date) }}</text>
            </view>
          </view>
        </view>
      </view>
      
      <view class="footer">
        <text class="last-played" v-if="stats.lastPlayedDate">
          上次游戏: {{ stats.lastPlayedDate }}
        </text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { GAME_MODES, getLeaderboard, getGameStats, type LeaderboardItem, type GameStats } from '@/utils/game'

const currentMode = ref('classic')
const leaderboard = ref<LeaderboardItem[]>([])
const stats = ref<GameStats>({
  totalGames: 0,
  totalScore: 0,
  highestScore: 0,
  averageScore: 0,
  lastPlayedDate: ''
})

const modeNames: Record<string, string> = {
  classic: '经典',
  timed: '限时',
  moves: '步数',
  challenge: '挑战',
  ikun: 'ikun'
}

onMounted(() => {
  loadLeaderboard()
})

watch(currentMode, () => {
  loadLeaderboard()
})

function loadLeaderboard() {
  leaderboard.value = getLeaderboard(currentMode.value)
  stats.value = getGameStats(currentMode.value)
}

function switchMode(mode: string) {
  currentMode.value = mode
}

function getTabName(mode: string): string {
  return modeNames[mode] || mode
}

function getModeFullName(mode: string): string {
  const config = GAME_MODES[mode as keyof typeof GAME_MODES]
  if (config) {
    return config.name
  }
  return mode === 'level' ? '关卡模式' : mode
}

function getMedal(index: number): string {
  const medals = ['🥇', '🥈', '🥉']
  return medals[index]
}

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  try {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    
    if (days === 0) {
      return '今天'
    } else if (days === 1) {
      return '昨天'
    } else if (days < 7) {
      return `${days}天前`
    } else {
      return dateStr.split(' ')[0]
    }
  } catch {
    return dateStr
  }
}

function goBack() {
  uni.navigateBack()
}
</script>

<style lang="scss" scoped>
.leaderboard-container {
  width: 100%;
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
}

.leaderboard-card {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 20px;
  padding: 25px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  width: 100%;
  max-width: 500px;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.back-btn {
  background: transparent;
  border: none;
  font-size: 20px;
  color: #764ba2;
  padding: 5px 10px;
}

.title {
  font-size: 24px;
  font-weight: bold;
  color: #764ba2;
}

.tabs {
  margin-bottom: 15px;
}

.tabs-scroll {
  width: 100%;
  white-space: nowrap;
}

.tabs-inner {
  display: inline-flex;
  gap: 8px;
  padding: 5px 0;
}

.tab-item {
  padding: 8px 14px;
  border-radius: 20px;
  font-size: 13px;
  background: #f0f0f0;
  color: #666;
  transition: all 0.3s;
  flex-shrink: 0;
}

.tab-item.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  transform: scale(1.05);
}

.stats-panel {
  display: flex;
  justify-content: space-around;
  padding: 15px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  margin-bottom: 15px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 20px;
  font-weight: bold;
  color: white;
}

.stat-label {
  display: block;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  margin-top: 2px;
}

.content {
  max-height: 350px;
  overflow-y: auto;
}

.empty {
  text-align: center;
  padding: 40px 20px;
}

.empty-icon {
  display: block;
  font-size: 60px;
  margin-bottom: 15px;
  opacity: 0.5;
}

.empty-text {
  display: block;
  color: #888;
  font-size: 18px;
  margin-bottom: 10px;
}

.empty-tip {
  display: block;
  color: #aaa;
  font-size: 14px;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.list-item {
  display: flex;
  align-items: center;
  padding: 12px 15px;
  background: #f8f8f8;
  border-radius: 12px;
  transition: all 0.3s;
}

.list-item:active {
  transform: scale(0.98);
}

.list-item.gold {
  background: linear-gradient(145deg, #fff9c4, #fff59d);
  border: 2px solid #ffd700;
  box-shadow: 0 4px 15px rgba(255, 215, 0, 0.3);
}

.list-item.silver {
  background: linear-gradient(145deg, #f5f5f5, #e0e0e0);
  border: 2px solid #c0c0c0;
  box-shadow: 0 4px 15px rgba(192, 192, 192, 0.3);
}

.list-item.bronze {
  background: linear-gradient(145deg, #d7ccc8, #bcaaa4);
  border: 2px solid #cd7f32;
  box-shadow: 0 4px 15px rgba(205, 127, 50, 0.3);
}

.rank-wrapper {
  margin-right: 12px;
}

.rank {
  font-size: 28px;
  display: block;
  width: 40px;
  text-align: center;
}

.rank-number {
  width: 40px;
  height: 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50%;
  font-size: 16px;
  font-weight: bold;
}

.info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.player-avatar-small {
  font-size: 20px;
}

.name {
  font-size: 16px;
  color: #333;
  font-weight: 600;
}

.stats-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.score-info, .level-info, .games-info {
  font-size: 12px;
  color: #666;
}

.date-info {
  font-size: 11px;
  color: #999;
}

.footer {
  margin-top: 15px;
  text-align: center;
}

.last-played {
  font-size: 12px;
  color: #aaa;
}

/* 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 999;
}

.modal-content {
  background: white;
  border-radius: 20px;
  padding: 30px;
  width: 80%;
  max-width: 320px;
  text-align: center;
}

.modal-title {
  display: block;
  font-size: 20px;
  font-weight: bold;
  color: #333;
  margin-bottom: 15px;
}

.modal-text {
  display: block;
  font-size: 15px;
  color: #666;
  margin-bottom: 10px;
}

.modal-warning {
  display: block;
  font-size: 13px;
  color: #f44336;
  margin-bottom: 20px;
}

.modal-buttons {
  display: flex;
  gap: 10px;
}

.modal-btn {
  flex: 1;
  padding: 12px;
  border-radius: 10px;
  font-size: 15px;
  border: none;
}

.cancel-btn {
  background: #f0f0f0;
  color: #666;
}

.confirm-btn {
  background: linear-gradient(135deg, #f44336 0%, #d32f2f 100%);
  color: white;
}
</style>
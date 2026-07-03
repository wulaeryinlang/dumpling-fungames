<template>
  <view class="mode-container">
	<!-- 背景装饰 -->
	<view class="bg-decoration">
	  <view class="bg-circle circle-1"></view>
	  <view class="bg-circle circle-2"></view>
	  <view class="bg-circle circle-3"></view>
	  <view class="bg-star star-1">⭐</view>
	  <view class="bg-star star-2">🌟</view>
	  <view class="bg-star star-3">✨</view>
	  <view class="bg-star star-4">💫</view>
	  <view class="bg-star star-5">🎮</view>
	  <view class="bg-star star-6">🎯</view>
	  <view class="bg-star star-7">🎲</view>
	  <view class="bg-star star-8">🎰</view>
	  <view class="bg-star star-9">🏆</view>
	  <view class="bg-star star-10">🎁</view>
	  <view class="bg-cloud cloud-1">☁️</view>
	  <view class="bg-cloud cloud-2">☁️</view>
	</view>
    <view class="mode-card">
      <view class="header">
        <view class="back-btn" @tap="goBack">←</view>
        <text class="subtitle">选择游戏模式</text>
        <view class="placeholder"></view>
      </view>
      <view class="mode-grid">
        <view
          v-for="(config, mode) in GAME_MODES"
          :key="mode"
          class="mode-item"
          :class="{ 'ikun-item': mode === 'ikun' }"
          @tap="startGame(mode)"
        >
          <text class="mode-icon">{{ config.icon }}</text>
          <text class="mode-name">{{ config.name }}</text>
          <text class="mode-desc">{{ config.desc }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { GAME_MODES } from '@/utils/game'

function goBack() {
  uni.navigateBack({
    fail: () => {
      uni.switchTab({ url: '/pages/game/game' })
    }
  })
}

function startGame(mode: string) {
  uni.navigateTo({ url: `/pages/ling/pages/game/index?mode=${mode}` })
}
</script>

<style lang="scss" scoped>
@import "@/utils/global.scss";

.mode-container {
  width: 100%;
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 40rpx;
  box-sizing: border-box;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  animation: slideUp 0.4s ease-out;
}

@keyframes slideUp {
  from { opacity: 0; transform: translateY(40rpx); }
  to { opacity: 1; transform: translateY(0); }
}

.mode-card {
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(24rpx);
  -webkit-backdrop-filter: blur(24rpx);
  border-radius: 48rpx;
  padding: 60rpx 50rpx;
  box-shadow: 0 24rpx 120rpx rgba(0, 0, 0, 0.35);
  width: 100%;
  max-width: 650rpx;
  margin: 0 auto;
  text-align: center;
  position: relative;
  z-index: 1;
  border: 1rpx solid rgba(255, 255, 255, 0.5);
  animation: cardIn 0.5s ease-out;
}

@keyframes cardIn {
  from { opacity: 0; transform: scale(0.92) translateY(20rpx); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25px;
}

.back-btn {
  width: 40px;
  height: 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 20px;
  color: #764ba2;
  background: rgba(118, 75, 162, 0.1);
  border-radius: 50%;
  cursor: pointer;
}

.back-btn:active {
  background: rgba(118, 75, 162, 0.2);
  transform: scale(0.95);
}

.placeholder {
  width: 40px;
}

.subtitle {
  color: #888;
  font-size: 16px;
  display: block;
  margin-bottom: 25px;
}

.mode-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 15px;
  margin-bottom: 25px;
}

.mode-item {
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  border-radius: 15px;
  padding: 20px;
  transition: all 0.3s;
}

.mode-item:active {
  transform: scale(0.95);
}

.ikun-item {
  background: linear-gradient(135deg, #1a1a2e 0%, #e94560 100%);
}

.mode-icon {
  font-size: 32px;
  display: block;
  margin-bottom: 10px;
}

.mode-name {
  font-size: 16px;
  font-weight: bold;
  color: #333;
  display: block;
  margin-bottom: 5px;
}

.ikun-item .mode-name {
  color: #fff;
}

.mode-desc {
  font-size: 12px;
  color: #666;
  display: block;
}

.ikun-item .mode-desc {
  color: rgba(255, 255, 255, 0.8);
}
</style>
<template>
	<view class="container">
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
		<view class="content-wrapper">
			<view class="header">
				<view class="title">🏆 排行榜</view>
				<view class="subtitle">天上天下，唯吾独尊</view>
			</view>

			<!-- 排行榜类型切换 -->
			<view class="tab-switch">
				<view 
					class="tab-item" 
					:class="{ active: currentTab === 'normal' }"
					@tap="switchTab('normal')"
				>
					<text>闯关榜</text>
				</view>
				<view 
					class="tab-item" 
					:class="{ active: currentTab === 'endless' }"
					@tap="switchTab('endless')"
				>
					<text>无尽榜</text>
				</view>
			</view>

		<!-- 排行榜表格 -->
		<view class="ranking-table">
			<!-- 表头 -->
			<view class="table-header">
				<view class="th rank-col">排名</view>
				<view class="th user-col">玩家</view>
				<view class="th level-col">{{ currentTab === 'normal' ? '通关数' : '分数' }}</view>
				<view class="th score-col">{{ currentTab === 'normal' ? '最高关分数' : '' }}</view>
			</view>

			<!-- 数据行 -->
			<scroll-view scroll-y class="table-body">
				<view 
					v-for="(item, index) in rankings" 
					:key="item.id"
					class="table-row"
					:class="{ 'highlight': isCurrentUser(item.id), 'top3': index < 3 }"
				>
					<view class="td rank-col">
						<view class="rank-badge" :class="getRankClass(index)">
							<text v-if="index < 3">{{ ['🥇', '🥈', '🥉'][index] }}</text>
							<text v-else>{{ index + 1 }}</text>
						</view>
					</view>
					<view class="td user-col">
						<image 
							class="user-avatar" 
							:src="item.avatar || '/static/avatar/default.png'" 
							mode="aspectFill"
						></image>
						<view class="user-info">
							<text class="nickname">{{ item.nickname || item.username }}</text>
							<text class="username">@{{ item.username }}</text>
						</view>
					</view>
					<view class="td level-col">
						<text class="level-num">{{ currentTab === 'normal' ? item.maxLevel : item.endlessScore }}</text>
						<text class="level-text">{{ currentTab === 'normal' ? '关' : '分' }}</text>
					</view>
					<view class="td score-col" v-if="currentTab === 'normal'">
						<text class="score-num">{{ item.maxLevelScore || 0 }}</text>
						<text class="score-text">分</text>
					</view>
				</view>

				<!-- 加载状态 -->
				<view class="loading-row" v-if="loading">
					<text>加载中...</text>
				</view>

				<!-- 空状态 -->
				<view class="empty-row" v-if="!loading && rankings.length === 0">
					<text class="empty-icon">📊</text>
					<text class="empty-text">暂无排行数据</text>
					<text class="empty-tip">{{ currentTab === 'normal' ? '快来通关成为第一个上榜玩家吧！' : '快来挑战无尽模式吧！' }}</text>
				</view>
			</scroll-view>
		</view>

		<!-- 我的排名 -->
		<view class="my-rank" v-if="myRank">
			<view class="my-rank-label">我的排名</view>
			<view class="my-rank-info">
				<text class="my-rank-num">第 {{ myRank.rank }} 名</text>
				<view class="my-stats">
					<text class="my-level">{{ currentTab === 'normal' ? `已通关 ${myRank.maxLevel} 关` : `无尽模式 ${myRank.endlessScore || 0} 分` }}</text>
					<text class="my-score" v-if="currentTab === 'normal'">最高关分数 {{ myRank.maxLevelScore || 0 }} 分</text>
				</view>
			</view>
		</view>
		</view>
	</view>
</template>

<script>
	import db, { API_BASE_URL } from '@/utils/db.js'

	export default {
		data() {
			return {
				rankings: [],
				loading: false,
				currentUser: null,
				myRank: null,
				currentTab: 'normal'
			}
		},
		onShow() {
			this.currentUser = db.getCurrentUser()
			this.fetchRankings()
			// 进入排行榜时播放背景音乐
			if (uni.$bgm) {
				uni.$bgm.play()
			}
		},
		onLoad() {
			// 监听通关事件，刷新排行榜
			uni.$on('levelCompleted', () => {
				this.fetchRankings()
			})
		},
		onHide() {
			// 离开排行榜时暂停背景音乐
			if (uni.$bgm) {
				uni.$bgm.pause()
			}
		},
		onUnload() {
			uni.$off('levelCompleted')
			// 离开排行榜时暂停背景音乐
			if (uni.$bgm) {
				uni.$bgm.pause()
			}
		},
		methods: {
			// 切换标签
			switchTab(tab) {
				if (this.currentTab !== tab) {
					this.currentTab = tab
					this.fetchRankings()
				}
			},

			// 获取排行榜数据
			async fetchRankings() {
				this.loading = true
				try {
					const url = this.currentTab === 'normal' 
						? `${API_BASE_URL}/rankings` 
						: `${API_BASE_URL}/rankings/endless`
					
					const res = await uni.request({
						url: url,
						method: 'GET'
					})

					if (res.data.success) {
						this.rankings = res.data.data || []
						
						// 查找我的排名
						this.findMyRank()
					} else {
						console.error('获取排行榜失败:', res.data.message)
						uni.showToast({
							title: res.data.message || '获取失败',
							icon: 'none'
						})
					}
				} catch (error) {
					console.error('获取排行榜失败:', error)
					uni.showToast({
						title: '网络错误，请检查服务器连接',
						icon: 'none'
					})
				} finally {
					this.loading = false
				}
			},

			// 查找我的排名
			findMyRank() {
				if (!this.currentUser) {
					this.myRank = null
					return
				}
				
				const myIndex = this.rankings.findIndex(item => item.id === this.currentUser.id)
				if (myIndex !== -1) {
					this.myRank = {
						rank: myIndex + 1,
						...this.rankings[myIndex]
					}
				} else {
					this.myRank = null
				}
			},

			// 检查是否当前用户
			isCurrentUser(userId) {
				return this.currentUser && this.currentUser.id === userId
			},

			// 获取排名样式类
			getRankClass(index) {
				if (index === 0) return 'rank-1'
				if (index === 1) return 'rank-2'
				if (index === 2) return 'rank-3'
				return ''
			},

		}
	}
</script>

<style lang="scss" scoped>
@import "@/utils/global.scss";
	.container {
		min-height: 100vh;
		padding: 20rpx 20rpx 120rpx 20rpx;
		position: relative;
	}

	.bg-decoration{
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		z-index: 0;
		background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
	}

	.content-wrapper {
		position: relative;
		z-index: 1;
	}

	.header {
		text-align: center;
		padding: 40rpx 0;
	}

	.title {
		font-size: 48rpx;
		font-weight: bold;
		color: #fff;
		text-shadow: 0 4rpx 8rpx rgba(0, 0, 0, 0.2);
	}

	.subtitle {
		font-size: 28rpx;
		color: rgba(255, 255, 255, 0.8);
		margin-top: 10rpx;
	}

	/* 标签切换 */
	.tab-switch {
		display: flex;
		background: rgba(255, 255, 255, 0.3);
		border-radius: 40rpx;
		padding: 8rpx;
		max-width: 360rpx;
		margin: 0 auto;
	}

	.tab-item {
		flex: 1;
		text-align: center;
		padding: 20rpx 30rpx;
		border-radius: 32rpx;
		font-size: 28rpx;
		color: #fff;
		transition: all 0.3s ease;
	}

	.tab-item.active {
		background: rgba(255, 255, 255, 0.9);
		color: #667eea;
		font-weight: bold;
	}

	/* 排行榜表格 */
	.ranking-table {
		background: rgba(255, 255, 255, 0.5);
		border-radius: 24rpx;
		overflow: hidden;
		box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.2);
		margin-top: 20rpx;
	}

	.table-header {
		display: flex;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		padding: 30rpx 20rpx;
	}

	.th {
		color: #fff;
		font-size: 28rpx;
		font-weight: bold;
		text-align: center;
	}

	.table-body {
		max-height: 800rpx;
	}

	.table-row {
		display: flex;
		padding: 24rpx 20rpx;
		border-bottom: 1rpx solid #f0f0f0;
		align-items: center;
		transition: background 0.2s;
	}

	.table-row:last-child {
		border-bottom: none;
	}

	.table-row.highlight {
		background: linear-gradient(90deg, #fff9e6, #fff);
	}

	.table-row.top3 {
		background: linear-gradient(90deg, rgba(255, 215, 0, 0.1), rgba(255, 215, 0, 0.05));
	}

	.td {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	/* 列宽 */
	.rank-col {
		width: 120rpx;
	}

	.user-col {
		flex: 1;
		justify-content: flex-start;
		padding-left: 20rpx;
	}

	.level-col {
		width: 120rpx;
		flex-direction: column;
	}

	.score-col {
		width: 150rpx;
		flex-direction: column;
	}

	/* 排名徽章 */
	.rank-badge {
		width: 64rpx;
		height: 64rpx;
		border-radius: 50%;
		background: #f0f0f0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 32rpx;
		font-weight: bold;
		color: #666;
	}

	.rank-badge.rank-1 {
		background: linear-gradient(135deg, #ffd700, #ffed4e);
		box-shadow: 0 4rpx 16rpx rgba(255, 215, 0, 0.5);
	}

	.rank-badge.rank-2 {
		background: linear-gradient(135deg, #c0c0c0, #e8e8e8);
		box-shadow: 0 4rpx 16rpx rgba(192, 192, 192, 0.5);
	}

	.rank-badge.rank-3 {
		background: linear-gradient(135deg, #cd7f32, #daa520);
		box-shadow: 0 4rpx 16rpx rgba(205, 127, 50, 0.5);
	}

	/* 用户信息 */
	.user-avatar {
		width: 80rpx;
		height: 80rpx;
		border-radius: 50%;
		margin-right: 20rpx;
		background: #f0f0f0;
		border: 4rpx solid #fff;
		box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
	}

	.user-info {
		display: flex;
		flex-direction: column;
	}

	.nickname {
		font-size: 30rpx;
		color: #333;
		font-weight: 600;
		max-width: 200rpx;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.username {
		font-size: 24rpx;
		color: #999;
		margin-top: 4rpx;
	}

	/* 通关数 */
	.level-num {
		font-size: 40rpx;
		font-weight: bold;
		color: #667eea;
	}

	.level-text {
		font-size: 24rpx;
		color: #999;
		margin-top: 4rpx;
	}

	/* 最高关分数 */
	.score-num {
		font-size: 36rpx;
		font-weight: bold;
		color: #FF6B6B;
	}

	.score-text {
		font-size: 24rpx;
		color: #999;
		margin-top: 4rpx;
	}

	/* 加载状态 */
	.loading-row {
		text-align: center;
		padding: 40rpx;
		color: #999;
		font-size: 28rpx;
	}

	/* 空状态 */
	.empty-row {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 100rpx 40rpx;
	}

	.empty-icon {
		font-size: 80rpx;
		margin-bottom: 20rpx;
	}

	.empty-text {
		font-size: 32rpx;
		color: #666;
		margin-bottom: 10rpx;
	}

	.empty-tip {
		font-size: 26rpx;
		color: #999;
	}

	/* 我的排名 */
	.my-rank {
		margin-top: 30rpx;
		background: rgba(255, 255, 255, 0.5);
		border-radius: 24rpx;
		padding: 30rpx;
		display: flex;
		justify-content: space-between;
		align-items: center;
		box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.2);
	}

	.my-rank-label {
		font-size: 28rpx;
		color: #666;
	}

	.my-rank-info {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
	}

	.my-rank-num {
		font-size: 36rpx;
		font-weight: bold;
		color: #667eea;
	}

	.my-stats {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
	}

	.my-level {
		font-size: 24rpx;
		color: #999;
		margin-top: 6rpx;
	}

	.my-score {
		font-size: 24rpx;
		color: #FF6B6B;
		margin-top: 4rpx;
	}
</style>

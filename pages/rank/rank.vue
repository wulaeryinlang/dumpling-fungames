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
				<view class="th op-col" v-if="isSuperAdmin">操作</view>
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
					<view class="td op-col" v-if="isSuperAdmin">
						<text class="op-btn op-edit" @tap.stop="openEditModal(item)">✏️</text>
						<text class="op-btn op-del" @tap.stop="confirmDelete(item)">🗑️</text>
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
		<tab-bar></tab-bar>
	</view>

	<!-- 排行榜编辑弹窗（超级管理员专属） -->
	<view class="modal-mask" v-if="showEditModal" @tap="closeEditModal">
		<view class="modal-container" @tap.stop>
			<view class="modal-header">
				<text class="modal-title">编辑排行 · {{ editingItem.nickname || editingItem.username }}</text>
				<text class="modal-close" @tap="closeEditModal">✕</text>
			</view>
			<view class="modal-body">
				<template v-if="currentTab === 'normal'">
					<view class="form-item">
						<text class="form-label">通关数</text>
						<input class="form-input" type="number" v-model="editMaxLevel" @tap.stop />
					</view>
					<view class="form-item">
						<text class="form-label">最高关分数</text>
						<input class="form-input" type="number" v-model="editMaxLevelScore" @tap.stop />
					</view>
				</template>
				<view class="form-item" v-else>
					<text class="form-label">无尽分数</text>
					<input class="form-input" type="number" v-model="editEndlessScore" @tap.stop />
				</view>
			</view>
			<view class="modal-footer">
				<button class="modal-btn btn-cancel" @tap="closeEditModal">取消</button>
				<button class="modal-btn btn-confirm" @tap="saveRanking" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</button>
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
					isSuperAdmin: false,
					loading: false,
					currentUser: null,
					myRank: null,
					currentTab: 'normal',
					showEditModal: false,
					editingItem: null,
					editMaxLevel: 0,
					editMaxLevelScore: 0,
					editEndlessScore: 0,
					saving: false
				}
			},
			onShow() {
				this.currentUser = db.getCurrentUser()
				this.isSuperAdmin = !!(this.currentUser && this.currentUser.role === 2)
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

				// 打开编辑弹窗（超级管理员）
				openEditModal(item) {
					if (!this.isSuperAdmin) return
					this.editingItem = item
					this.editMaxLevel = item.maxLevel > 0 ? item.maxLevel : 0
					this.editMaxLevelScore = item.maxLevelScore || 0
					this.editEndlessScore = item.endlessScore || 0
					this.showEditModal = true
				},

				closeEditModal() {
					this.showEditModal = false
					this.editingItem = null
				},

				// 保存排行榜修改
				async saveRanking() {
					if (!this.editingItem || this.saving) return
					this.saving = true
					try {
						const data = { tab: this.currentTab }
						if (this.currentTab === 'normal') {
							data.maxLevel = Number(this.editMaxLevel) || 0
							data.maxLevelScore = Number(this.editMaxLevelScore) || 0
						} else {
							data.endlessScore = Number(this.editEndlessScore) || 0
						}
						const res = await uni.request({
							url: `${API_BASE_URL}/admin/rankings/${this.editingItem.id}`,
							method: 'PUT',
							header: { 'Content-Type': 'application/json' },
							data
						})
						if (res.data.success) {
							uni.showToast({ title: '已更新', icon: 'success' })
							this.closeEditModal()
							this.fetchRankings()
						} else {
							uni.showToast({ title: res.data.message || '更新失败', icon: 'none' })
						}
					} catch (error) {
						uni.showToast({ title: '网络错误', icon: 'none' })
					} finally {
						this.saving = false
					}
				},

				// 确认删除上榜记录
				confirmDelete(item) {
					if (!this.isSuperAdmin) return
					const name = item.nickname || item.username
					uni.showModal({
						title: '确认移除',
						content: `确定把「${name}」从排行榜移除吗？此操作不可恢复！`,
						confirmColor: '#FF6B6B',
						success: (res) => {
							if (res.confirm) this.doDeleteRanking(item)
						}
					})
				},

				async doDeleteRanking(item) {
					try {
						const res = await uni.request({
							url: `${API_BASE_URL}/admin/rankings/${item.id}`,
							method: 'DELETE'
						})
						if (res.data.success) {
							uni.showToast({ title: '已移除', icon: 'success' })
							this.fetchRankings()
						} else {
							uni.showToast({ title: res.data.message || '移除失败', icon: 'none' })
						}
					} catch (error) {
						uni.showToast({ title: '网络错误', icon: 'none' })
					}
				}
		}
	}
</script>

<style lang="scss" scoped>
@import "@/utils/global.scss";
	.container {
		min-height: 100vh;
		padding: calc(20rpx + env(safe-area-inset-top)) 20rpx calc(120rpx + env(safe-area-inset-bottom));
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
		width: 100%;
		max-width: 860rpx;
		margin: 0 auto;
		padding-bottom: calc(160rpx + env(safe-area-inset-bottom));
		box-sizing: border-box;
	}

	@media screen and (min-width: 520px) {
		.content-wrapper {
			max-width: 480px;
		}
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
		background: rgba(255, 255, 255, 0.08);
		backdrop-filter: blur(20rpx);
		-webkit-backdrop-filter: blur(20rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.14);
		border-radius: 28rpx;
		overflow: hidden;
		box-shadow: 0 12rpx 40rpx rgba(0, 0, 0, 0.25);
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
		border-bottom: 1rpx solid rgba(255, 255, 255, 0.08);
		align-items: center;
		transition: background 0.2s;
	}

	.table-row:last-child {
		border-bottom: none;
	}

	.table-row.highlight {
		background: linear-gradient(90deg, rgba(255, 209, 102, 0.18), rgba(255, 209, 102, 0.06));
		border-left: 6rpx solid #ffd166;
	}

	.table-row.top3 {
		background: linear-gradient(90deg, rgba(255, 215, 0, 0.12), rgba(255, 215, 0, 0.04));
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

	/* 操作列（超级管理员） */
	.op-col {
		width: 110rpx;
		gap: 8rpx;
	}

	.op-btn {
		font-size: 34rpx;
		padding: 6rpx;
		line-height: 1;
	}

	.op-edit {
		filter: drop-shadow(0 0 6rpx rgba(102, 126, 234, 0.6));
	}

	.op-del {
		filter: drop-shadow(0 0 6rpx rgba(255, 107, 107, 0.6));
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
		color: #fff;
		font-weight: 600;
		max-width: 200rpx;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.username {
		font-size: 24rpx;
		color: rgba(255, 255, 255, 0.55);
		margin-top: 4rpx;
	}

	/* 通关数 */
	.level-num {
		font-size: 40rpx;
		font-weight: bold;
		color: #f093fb;
	}

	.level-text {
		font-size: 24rpx;
		color: rgba(255, 255, 255, 0.55);
		margin-top: 4rpx;
	}

	/* 最高关分数 */
	.score-num {
		font-size: 36rpx;
		font-weight: bold;
		color: #ffd166;
	}

	.score-text {
		font-size: 24rpx;
		color: rgba(255, 255, 255, 0.55);
		margin-top: 4rpx;
	}

	/* 加载状态 */
	.loading-row {
		text-align: center;
		padding: 40rpx;
		color: rgba(255, 255, 255, 0.6);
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
		color: #fff;
		margin-bottom: 10rpx;
	}

	.empty-tip {
		font-size: 26rpx;
		color: rgba(255, 255, 255, 0.55);
	}

	/* 我的排名 */
	.my-rank {
		margin-top: 30rpx;
		background:
			linear-gradient(90deg, rgba(102, 126, 234, 0.25), rgba(166, 107, 255, 0.12));
		backdrop-filter: blur(20rpx);
		-webkit-backdrop-filter: blur(20rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.16);
		border-radius: 28rpx;
		padding: 30rpx 34rpx;
		display: flex;
		justify-content: space-between;
		align-items: center;
		box-shadow: 0 12rpx 40rpx rgba(0, 0, 0, 0.3);
	}

	.my-rank-label {
		font-size: 28rpx;
		color: rgba(255, 255, 255, 0.75);
	}

	.my-rank-info {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
	}

	.my-rank-num {
		font-size: 36rpx;
		font-weight: bold;
		background: linear-gradient(135deg, #ffd166, #f093fb);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
	}

	.my-stats {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
	}

	.my-level {
		font-size: 24rpx;
		color: rgba(255, 255, 255, 0.6);
		margin-top: 6rpx;
	}

	.my-score {
		font-size: 24rpx;
		color: #ffd166;
		margin-top: 4rpx;
	}

	/* 排行榜编辑弹窗 — 与全局玻璃拟态暗色主题一致 */
	.modal-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.55);
		backdrop-filter: blur(4rpx);
		-webkit-backdrop-filter: blur(4rpx);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 999;
		padding: 40rpx;
		box-sizing: border-box;
	}

	.modal-container {
		width: 100%;
		max-width: 620rpx;
		background:
			radial-gradient(circle at 90% 0%, rgba(244, 147, 251, 0.12) 0%, transparent 45%),
			rgb(26, 30, 52);
		border: 1rpx solid rgba(255, 255, 255, 0.16);
		border-radius: 32rpx;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		box-shadow: 0 30rpx 80rpx rgba(0, 0, 0, 0.5);
		animation: modalUp 0.3s ease-out;
		box-sizing: border-box;
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 32rpx 36rpx;
		border-bottom: 1rpx solid rgba(255, 255, 255, 0.12);
	}

	.modal-title {
		font-size: 32rpx;
		font-weight: bold;
		background: linear-gradient(135deg, #a8b4ff, #f093fb);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
	}

	.modal-close {
		font-size: 40rpx;
		color: rgba(255, 255, 255, 0.6);
		padding: 0 10rpx;
	}

	.modal-body {
		padding: 32rpx 36rpx 8rpx;
	}

	.form-item {
		margin-bottom: 24rpx;
	}

	.form-label {
		display: block;
		font-size: 27rpx;
		color: rgba(255, 255, 255, 0.85);
		margin-bottom: 14rpx;
	}

	.form-input {
		width: 100%;
		height: 84rpx;
		background: rgba(255, 255, 255, 0.08);
		border: 1rpx solid rgba(255, 255, 255, 0.16);
		border-radius: 22rpx;
		padding: 0 26rpx;
		font-size: 28rpx;
		color: #fff;
		box-sizing: border-box;
		transition: all 0.25s ease;
	}

	.form-input:focus {
		border-color: #a66bff;
		background: rgba(255, 255, 255, 0.12);
	}

	.modal-footer {
		display: flex;
		gap: 20rpx;
		padding: 24rpx 36rpx 36rpx;
		border-top: 1rpx solid rgba(255, 255, 255, 0.1);
	}

	.modal-btn {
		flex: 1;
		height: 88rpx;
		line-height: 88rpx;
		border-radius: 44rpx;
		font-size: 30rpx;
		font-weight: 600;
	}

	.btn-cancel {
		background: rgba(255, 255, 255, 0.1);
		border: 1rpx solid rgba(255, 255, 255, 0.2);
		color: rgba(255, 255, 255, 0.85);
	}

	.btn-confirm {
		background: linear-gradient(135deg, #667eea, #a66bff);
		color: #fff;
		box-shadow: 0 10rpx 28rpx rgba(102, 126, 234, 0.4);
	}

	.btn-confirm[disabled] {
		background: linear-gradient(135deg, #3a4073, #5a4a8a);
		box-shadow: none;
	}

	.modal-btn::after {
		border: none;
	}

	@keyframes modalUp {
		from {
			opacity: 0;
			transform: translateY(40rpx) scale(0.96);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
</style>

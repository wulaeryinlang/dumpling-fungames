<template>
	<view class="game-container">
		<!-- 背景图片 -->
		<image class="bg-image" src="/static/IMG_20260616_204054.jpg" mode="aspectFill"></image>
		
		<!-- 顶部标题 -->
		<view class="header">
			<view class="title">团子消消乐</view>
			<view class="subtitle">最高通关: 第 {{ maxCompletedLevel + 1 }} 关</view>
		</view>

		<!-- 关卡网格区域 -->
		<scroll-view 
			scroll-y 
			class="levels-container"
			:enhanced="true"
			:bounces="true"
			:scroll-top="scrollTop"
			:scroll-with-animation="true"
			@scroll="onScroll"
		>
			<view class="levels-grid">
				<template v-for="(item, index) in reversedLevels" :key="index">
					<!-- 云朵分隔 - 在第15关和第16关之间 -->
					<view 
						v-if="item.isCloud"
						class="cloud-divider" 
						:class="{ 'cloud-hidden': maxCompletedLevel >= 14 }"
						@tap="showIceInfo"
					>
						<view class="cloud-shape">
							<view class="cloud-main"></view>
							<view class="cloud-puff cloud-puff-1"></view>
							<view class="cloud-puff cloud-puff-2"></view>
							<view class="cloud-puff cloud-puff-3"></view>
							<view class="cloud-puff cloud-puff-4"></view>
						</view>
						<view class="cloud-content">
							<image class="ice-icon" src="/static/icon/123.jpg" mode="aspectFill" />
							<view class="cloud-text">通关15关解锁</view>
							<view class="cloud-hint">点击了解新效果</view>
						</view>
					</view>
					
					<!-- 关卡节点 -->
					<view
						v-else
						:id="'level-' + item.originalIndex"
						class="level-item"
						:class="{
							'locked': !isLevelUnlocked(item.originalIndex),
							'current': item.originalIndex === maxCompletedLevel + 1,
							'completed': item.originalIndex <= maxCompletedLevel,
							'next': item.originalIndex === maxCompletedLevel + 1,
							'hidden-by-cloud': item.originalIndex >= 15 && maxCompletedLevel < 14,
							'col-left': item.colIndex === 0,
							'col-middle': item.colIndex === 1,
							'col-right': item.colIndex === 2
						}"
						@tap="onLevelTap(item.originalIndex)"
					>
						<view class="level-circle">
							<image v-if="item.originalIndex <= maxCompletedLevel" class="level-icon" src="/static/level/1.gif" mode="aspectFill" />
							<image v-else-if="item.originalIndex === maxCompletedLevel + 1" class="level-icon" src="/static/level/2.jpg" mode="aspectFill" />
							<image v-else class="level-icon" src="/static/level/3.jpg" mode="aspectFill" />
						</view>
						<view class="level-text">{{ item.originalIndex + 1 }}</view>
						<view v-if="levelStars[item.originalIndex]" class="level-stars">
							<text
								v-for="n in 3"
								:key="n"
								class="level-star"
								:class="{ 'level-star-active': n <= (levelStars[item.originalIndex] || 0) }"
							>★</text>
						</view>
					</view>
				</template>
			</view>
			
			<!-- 底部空间 -->
			<view class="bottom-space"></view>
		</scroll-view>

		<!-- 更多模式入口 -->
		<view class="more-mode-btn" @tap="goToMoreMode">
			<view class="more-icon">🎮</view>
			<view class="more-text">更多模式</view>
		</view>

		<!-- 无尽模式入口 -->
		<view class="endless-mode-btn" @tap="startEndlessMode">
			<view class="endless-icon">∞</view>
			<view class="endless-text">无尽模式</view>
		</view>

		<!-- 回到当前关卡按钮 -->
		<view 
			class="scroll-to-current-btn" 
			:class="{ 'btn-visible': !isCurrentLevelVisible }"
			@tap="scrollToCurrentLevel"
		>
			<view class="scroll-btn-icon">O</view>
			<view class="scroll-btn-text">回到当前关卡</view>
		</view>

		<!-- 关卡信息弹窗 -->
		<view v-if="showLevelModal" class="modal-overlay" @tap="closeModal">
			<view class="modal-content" @tap.stop>
				<view class="modal-header">
					<view class="modal-title">第 {{ selectedLevel + 1 }} 关</view>
					<view class="modal-status" :class="getModalStatusClass()">{{ getModalStatusText() }}</view>
				</view>
				
				<view class="modal-body">
						<view class="info-row">
							<text class="info-label">目标</text>
							<text class="info-value">消除 {{ levels[selectedLevel]?.targetCount }} 个{{ getColorName(levels[selectedLevel]?.targetColor) }}团子</text>
						</view>
						<view class="info-row" v-if="levelStars[selectedLevel]">
							<text class="info-label">最佳成绩</text>
							<view class="level-stars">
								<text
									v-for="n in 3"
									:key="n"
									class="level-star"
									:class="{ 'level-star-active': n <= (levelStars[selectedLevel] || 0) }"
								>★</text>
							</view>
						</view>
					</view>
				
				<view class="modal-footer">
					<button 
						class="btn-play" 
						:disabled="!isLevelUnlocked(selectedLevel)"
						@tap="startGame"
					>
						{{ isLevelUnlocked(selectedLevel) ? '开始游戏' : '关卡未解锁' }}
					</button>
					<button class="btn-close" @tap="closeModal">关闭</button>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import db from '@/utils/db.js'

export default {
	data() {
		return {
			levels: [
				{ id: 1, targetColor: 'red', targetCount: 12, colors: 4 },
				{ id: 2, targetColor: 'blue', targetCount: 14, colors: 4 },
				{ id: 3, targetColor: 'green', targetCount: 15, colors: 4 },
				{ id: 4, targetColor: 'yellow', targetCount: 16, colors: 4 },
				{ id: 5, targetColor: 'red', targetCount: 18, colors: 4 },
				{ id: 6, targetColor: 'blue', targetCount: 20, colors: 4 },
				{ id: 7, targetColor: 'green', targetCount: 22, colors: 4 },
				{ id: 8, targetColor: 'yellow', targetCount: 24, colors: 4 },
				{ id: 9, targetColor: 'red', targetCount: 26, colors: 4 },
				{ id: 10, targetColor: 'blue', targetCount: 28, colors: 4 },
				{ id: 11, targetColor: 'green', targetCount: 30, colors: 4 },
				{ id: 12, targetColor: 'yellow', targetCount: 32, colors: 4 },
				{ id: 13, targetColor: 'red', targetCount: 34, colors: 4 },
				{ id: 14, targetColor: 'blue', targetCount: 36, colors: 4 },
				{ id: 15, targetColor: 'green', targetCount: 38, colors: 4 },
				{ id: 16, targetColor: 'yellow', targetCount: 40, colors: 4, iceCount: 4 },
				{ id: 17, targetColor: 'red', targetCount: 42, colors: 4, iceCount: 5 },
				{ id: 18, targetColor: 'blue', targetCount: 44, colors: 4, iceCount: 6 },
				{ id: 19, targetColor: 'green', targetCount: 46, colors: 4, iceCount: 6 },
				{ id: 20, targetColor: 'yellow', targetCount: 48, colors: 4, iceCount: 7 },
				{ id: 21, targetColor: 'red', targetCount: 50, colors: 4, iceCount: 8 },
				{ id: 22, targetColor: 'blue', targetCount: 52, colors: 4, iceCount: 8 },
				{ id: 23, targetColor: 'green', targetCount: 54, colors: 4, iceCount: 9 },
				{ id: 24, targetColor: 'yellow', targetCount: 56, colors: 4, iceCount: 9 },
				{ id: 25, targetColor: 'red', targetCount: 58, colors: 4, iceCount: 10 },
				{ id: 26, targetColor: 'blue', targetCount: 60, colors: 4, iceCount: 10 },
				{ id: 27, targetColor: 'green', targetCount: 62, colors: 4, iceCount: 11 },
				{ id: 28, targetColor: 'yellow', targetCount: 64, colors: 4, iceCount: 11 },
				{ id: 29, targetColor: 'red', targetCount: 66, colors: 4, iceCount: 12 },
				{ id: 30, targetColor: 'blue', targetCount: 68, colors: 4, iceCount: 12 }
			],
			maxCompletedLevel: -1,
			showLevelModal: false,
			selectedLevel: 0,
			colors: ['#FF6B6B', '#4ECDC4', '#95E1D3', '#FFD93D', '#A8E6CF'],
			levelStars: {},
		scrollTop: 0,
			scrollIntoViewId: '',
			isCurrentLevelVisible: true,
			containerHeight: 0,
			hasInitialized: false,
			currentLevelId: '',
			scrollTimer: null
		}
	},
	computed: {
		// 重新排列关卡，从下到上、从左到右显示
		// 第1关在最底部左侧，第30关在最顶部
		reversedLevels() {
			const cols = 3
			const totalLevels = this.levels.length
			const rows = Math.ceil(totalLevels / cols)

			// 创建一个二维数组表示网格（从下到上）
			const grid = []
			for (let row = 0; row < rows; row++) {
				const rowLevels = []
				for (let col = 0; col < cols; col++) {
					const levelIndex = row * cols + col
					if (levelIndex < totalLevels) {
						rowLevels.push({
							...this.levels[levelIndex],
							originalIndex: levelIndex,
							isCloud: false,
							colIndex: col // 0=左, 1=中, 2=右
						})
					}
				}
				grid.unshift(rowLevels) // 将行插入到数组开头，实现从下到上
			}

			// 在第5行（关卡13-15，即索引12-14）和第6行（关卡16-18，即索引15-17）之间插入云朵
			if (totalLevels > 15 && this.maxCompletedLevel < 14) {
				const targetRowIndex = grid.findIndex(row => row.some(item => item.originalIndex === 14))
				if (targetRowIndex !== -1) {
					grid.splice(targetRowIndex, 0, [{ isCloud: true }])
				}
			}

			return grid.flat()
		}
	},

	onShow() {
		this.loadProgress()
		// 进入主页时播放背景音乐
		if (uni.$bgm) {
			uni.$bgm.play()
		}
	},
	onLoad() {
			// 监听通关事件
			uni.$on('levelCompleted', (data) => {
				if (data && data.level !== undefined && data.stars) {
					this.$set(this.levelStars, data.level, data.stars)
				}
				this.loadProgress()
			})
		},
	onReady() {
		// 页面渲染完成后计算滚动位置
		this.$nextTick(() => {
			this.calculateContainerHeight()
			this.scrollToCurrentLevel()
		})
	},
	onHide() {
		// 离开主页时暂停背景音乐
		if (uni.$bgm) {
			uni.$bgm.pause()
		}
	},
	onUnload() {
		// 移除监听
		uni.$off('levelCompleted')
		// 离开主页时暂停背景音乐
		if (uni.$bgm) {
			uni.$bgm.pause()
		}
	},
	updated() {
			if (!this.hasInitialized) {
				this.$nextTick(() => {
					this.calculateContainerHeight()
					this.scrollToCurrentLevel()
					this.hasInitialized = true
				})
			}
		},
	methods: {
		calculateContainerHeight() {
			const query = uni.createSelectorQuery().in(this)
			query.select('.levels-container').boundingClientRect((rect) => {
				if (rect) {
					this.containerHeight = rect.height
					this.scrollToCurrentLevel()
					this.checkCurrentLevelVisibility()
				}
			}).exec()
		},

		onScroll(e) {
			this.checkCurrentLevelVisibility()
		},

		checkCurrentLevelVisibility() {
			const currentLevelIndex = this.maxCompletedLevel + 1
			const currentLevelId = 'level-' + currentLevelIndex

			const query = uni.createSelectorQuery().in(this)
			query.select('.levels-container').boundingClientRect()
			query.select('#' + currentLevelId).boundingClientRect()
			query.exec((res) => {
				if (!res || res.length < 2) return
				const containerRect = res[0]
				const levelRect = res[1]
				if (!containerRect || !levelRect) return

				const isVisible = levelRect.top >= containerRect.top - 100 && levelRect.bottom <= containerRect.bottom + 150
				this.isCurrentLevelVisible = isVisible
			})
		},

		scrollToCurrentLevel() {
			const currentLevelIndex = this.maxCompletedLevel + 1
			const targetId = 'level-' + currentLevelIndex
			
			const query = uni.createSelectorQuery().in(this)
			query.select('#' + targetId).boundingClientRect((rect) => {
				if (rect && this.containerHeight) {
					const centerOffset = (this.containerHeight - rect.height) / 2
					const scrollPosition = Math.max(0, rect.top - centerOffset)
					
					this.scrollTop = scrollPosition
					
					setTimeout(() => {
						this.checkCurrentLevelVisibility()
					}, 500)
				}
			}).exec()
		},
		// 加载进度
			async loadProgress() {
				let useLocalStars = true

				try {
					const currentUser = db.getCurrentUser()
					if (currentUser && currentUser.id) {
						// 使用新的进度API获取详细进度
						const result = await db.getUserProgress(currentUser.id)
						if (result.success && result.progress) {
							// 使用服务器返回的最大通关关卡（服务器用 0 表示未通关，需要减 1 转为索引）
							this.maxCompletedLevel = result.progress.maxCompletedLevel > 0
								? result.progress.maxCompletedLevel - 1
								: -1

							// 同步到本地
							uni.setStorageSync('match3_max_level', this.maxCompletedLevel)
							uni.setStorageSync('match3_max_unlocked', result.progress.maxUnlockedLevel)

							// 从服务器返回的 records 构建 levelStars
							if (result.progress.records && result.progress.records.length > 0) {
								const starsMap = {}
								result.progress.records.forEach(record => {
									const levelIndex = record.level - 1
									starsMap[levelIndex] = record.stars
								})
								this.levelStars = starsMap
								useLocalStars = false
							}
						}
					}
				} catch (e) {
					console.error('加载进度失败:', e)
				}

				// 未使用服务器数据时降级到本地缓存
				if (useLocalStars) {
					const saved = uni.getStorageSync('match3_max_level')
					if (saved !== '') {
						this.maxCompletedLevel = saved
					}

					const localStars = {}
					for (let i = 0; i < this.levels.length; i++) {
						const stars = uni.getStorageSync(`match3_level_stars_${i}`)
						if (stars) {
							localStars[i] = stars
						}
					}
					this.levelStars = localStars
				}

				// 加载完成后滚动到当前关卡
				this.$nextTick(() => {
					this.calculateContainerHeight()
					this.scrollToCurrentLevel()
				})
			},
		// 获取颜色
			getColorByIndex(index) {
				return this.colors[index - 1] || '#999'
			},

			// 获取颜色名称
			getColorName(color) {
				const names = { red: '长离', blue: '守岸人', green: '今汐', yellow: '卡提希娅' }
				return names[color] || color
			},

		// 检查关卡是否解锁
		isLevelUnlocked(index) {
			// 第一关默认解锁
			if (index === 0) return true
			
			// 使用响应式的最大通关关卡，确保实时更新
			// 最大解锁关卡 = 最大通关关卡 + 1（可以挑战下一关）
			const maxUnlocked = this.maxCompletedLevel + 1
			
			// 关卡索引小于等于最大解锁关卡则解锁
			return index <= maxUnlocked
		},

		// 点击关卡
		onLevelTap(index) {
			this.selectedLevel = index
			this.showLevelModal = true
		},

		// 关闭弹窗
		closeModal() {
			this.showLevelModal = false
		},

		// 获取弹窗状态文本
		getModalStatusText() {
			if (this.selectedLevel < this.maxCompletedLevel) return '已通关'
			if (this.selectedLevel === this.maxCompletedLevel) return '当前关卡'
			if (this.selectedLevel === this.maxCompletedLevel + 1) return '可挑战'
			return '未解锁'
		},

		// 获取弹窗状态样式
		getModalStatusClass() {
			if (this.selectedLevel < this.maxCompletedLevel) return 'status-completed'
			if (this.selectedLevel === this.maxCompletedLevel) return 'status-current'
			if (this.selectedLevel === this.maxCompletedLevel + 1) return 'status-next'
			return 'status-locked'
		},

		// 开始游戏
		startGame() {
			this.closeModal()
			if (this.selectedLevel >= 15) {
				// 16关及以后（索引15开始）使用level2.vue
				uni.navigateTo({
					url: `/pages/game/level/level2?level=${this.selectedLevel}`
				})
			} else {
				uni.navigateTo({
					url: `/pages/game/level/level?level=${this.selectedLevel}`
				})
			}
		},

		// 开始无尽模式
		startEndlessMode() {
			uni.navigateTo({
				url: '/pages/game/level/level?mode=endless'
			})
		},
		
		showIceInfo() {
			uni.showModal({
				title: '薄荷团子说明',
				content: '薄荷团子是一种特殊团子，它固定不动，无法参与消除。只有当旁边有团子消除时，薄荷才会一起消失。',
				showCancel: false,
				confirmText: '知道了'
			})
		},

		// 跳转更多模式
		goToMoreMode() {
			uni.navigateTo({
				url: '/pages/ling/pages/mode/index'
			})
		}
	}
}
</script>

<style scoped>
.game-container {
	height: 100vh;
	display: flex;
	flex-direction: column;
	position: relative;
}

.bg-image {
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	z-index: 0;
}

.header {
	padding: 40rpx 30rpx;
	text-align: center;
	background: rgba(255,255,255,0.9);
	backdrop-filter: blur(10px);
	position: sticky;
	top: 0;
	z-index: 10;
	flex-shrink: 0;
}

.title {
	font-size: 44rpx;
	font-weight: bold;
	color: #2E7D32;
	text-shadow: 2rpx 2rpx 4rpx rgba(0,0,0,0.1);
}

.subtitle {
	font-size: 28rpx;
	color: #666;
	margin-top: 10rpx;
}

.levels-container {
	flex: 1;
	position: relative;
	z-index: 1;
	padding: 0 40rpx 120rpx 40rpx;
}

.levels-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	row-gap:80rpx;
	column-gap: 30rpx;
	max-width: 600rpx;
	margin: 0 auto;
	padding: 60rpx 0;
}

.level-item {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 20rpx;
	transition: all 0.3s ease;
}

/* 左列关卡下沉 */
.level-item.col-left {
	transform: translateY(30rpx);
}

/* 右列关卡上升 */
.level-item.col-right {
	transform: translateY(-30rpx);
}

.level-item.locked {
	opacity: 0.5;
}

.level-item.locked .level-circle {
	background: #ccc;
}

.level-item.current .level-circle {
	background: linear-gradient(135deg, #FFD700, #FFA000);
	animation: pulse 1.5s ease-in-out infinite;
}

.level-item.next .level-circle {
	background: linear-gradient(135deg, #4CAF50, #66BB6A);
}

.level-item.completed .level-circle {
	background: linear-gradient(135deg, #2196F3, #42A5F5);
}

@keyframes pulse {
	0%, 100% { transform: scale(1); box-shadow: 0 0 20rpx rgba(255,215,0,0.5); }
	50% { transform: scale(1.1); box-shadow: 0 0 40rpx rgba(255,215,0,0.8); }
}

.level-circle {
	width: 100rpx;
	height: 100rpx;
	border-radius: 50%;
	background: linear-gradient(135deg, #4CAF50, #66BB6A);
	display: flex;
	align-items: center;
	justify-content: center;
	box-shadow: 0 4rpx 20rpx rgba(0,0,0,0.2);
	border: 6rpx solid #fff;
}

.level-icon {
	width: 80rpx;
	height: 80rpx;
	border-radius: 50%;
}

.level-text {
		font-size: 32rpx;
		font-weight: bold;
		color: #2E7D32;
		margin-top: 10rpx;
		text-shadow: 1rpx 1rpx 2rpx rgba(255,255,255,0.8);
	}

	.level-stars {
		display: flex;
		gap: 4rpx;
		margin-top: 6rpx;
	}

	.level-star {
		font-size: 24rpx;
		color: #ddd;
	}

	.level-star-active {
		color: #d40000;
	}

.bottom-space {
	height: 40rpx;
}

/* 弹窗样式 */
.modal-overlay {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: rgba(0,0,0,0.6);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1000;
}

.modal-content {
	background: #fff;
	border-radius: 24rpx;
	width: 80%;
	max-width: 600rpx;
	overflow: hidden;
	animation: modalShow 0.3s ease;
}

@keyframes modalShow {
	from { transform: scale(0.8); opacity: 0; }
	to { transform: scale(1); opacity: 1; }
}

.modal-header {
	background: linear-gradient(135deg, #4CAF50, #66BB6A);
	padding: 40rpx;
	text-align: center;
}

.modal-title {
	font-size: 40rpx;
	font-weight: bold;
	color: #fff;
}

.modal-status {
	display: inline-block;
	padding: 8rpx 24rpx;
	border-radius: 30rpx;
	font-size: 24rpx;
	margin-top: 16rpx;
	color: #fff;
}

.status-completed { background: #2196F3; }
.status-current { background: #FFD700; color: #333; }
.status-next { background: #4CAF50; }
.status-locked { background: #999; }

.modal-body {
	padding: 40rpx;
}

.info-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 20rpx 0;
	border-bottom: 1rpx solid #f0f0f0;
}

.info-label {
	font-size: 28rpx;
	color: #666;
}

.info-value {
	font-size: 32rpx;
	font-weight: bold;
	color: #333;
}

.modal-footer {
	padding: 0 40rpx 40rpx;
	display: flex;
	flex-direction: column;
	gap: 20rpx;
}

.btn-play {
	height: 88rpx;
	line-height: 88rpx;
	background: linear-gradient(135deg, #4CAF50, #66BB6A);
	color: #fff;
	font-size: 32rpx;
	font-weight: bold;
	border-radius: 44rpx;
}

.btn-play[disabled] {
	background: #ccc;
}

.btn-close {
	height: 80rpx;
	line-height: 80rpx;
	background: #f5f5f5;
	color: #666;
	font-size: 28rpx;
	border-radius: 40rpx;
}

.btn-play::after,
.btn-close::after {
	border: none;
}

/* 更多模式按钮 */
.more-mode-btn {
	position: fixed;
	bottom: 220rpx;
	left: 30rpx;
	width: 50px;
	height: 50px;
	background: linear-gradient(135deg, #FF9800, #FFC107);
	border-radius: 50%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-shadow: 0 8rpx 30rpx rgba(255, 152, 0, 0.5);
	border: 6rpx solid #fff;
	z-index: 100;
	animation: morePulse 2s ease-in-out infinite;
}

@keyframes morePulse {
	0%, 100% { transform: scale(1); }
	50% { transform: scale(1.05); }
}

.more-icon {
	font-size: 48rpx;
	color: #fff;
	font-weight: bold;
	line-height: 1;
}

.more-text {
	font-size: 20rpx;
	color: #fff;
	margin-top: 4rpx;
	font-weight: bold;
}

/* 无尽模式按钮 */
.endless-mode-btn {
	position: fixed;
	bottom: 180px;
	left: 30rpx;
	width: 50px;
	height: 50px;
	background: linear-gradient(135deg, #9C27B0, #E040FB);
	border-radius: 50%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-shadow: 0 8rpx 30rpx rgba(156, 39, 176, 0.5);
	border: 6rpx solid #fff;
	z-index: 100;
	animation: endlessPulse 2s ease-in-out infinite;
}

@keyframes endlessPulse {
	0%, 100% { transform: scale(1); }
	50% { transform: scale(1.05); }
}

.endless-icon {
	font-size: 48rpx;
	color: #fff;
	font-weight: bold;
	line-height: 1;
}

.endless-text {
	font-size: 20rpx;
	color: #fff;
	margin-top: 4rpx;
}

.cloud-divider {
	grid-column: 1 / -1;
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 40rpx 0;
	transition: all 0.5s ease;
	position: relative;
	z-index: 20;
}

.cloud-divider.cloud-hidden {
	opacity: 0;
	height: 0;
	padding: 0;
	overflow: hidden;
}

.cloud-shape {
	position: relative;
	width: 560rpx;
	height: 120rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.cloud-main {
	position: absolute;
	width: 280rpx;
	height: 80rpx;
	background: #fff;
	border-radius: 40rpx;
	box-shadow: 0 8rpx 30rpx rgba(0,0,0,0.15);
}

.cloud-puff {
	position: absolute;
	background: #fff;
	border-radius: 50%;
	box-shadow: 0 4rpx 15rpx rgba(0,0,0,0.1);
}

.cloud-puff-1 {
	width: 80rpx;
	height: 80rpx;
	top: -35rpx;
	left: 90rpx;
}

.cloud-puff-2 {
	width: 70rpx;
	height: 70rpx;
	top: -25rpx;
	left: 160rpx;
}

.cloud-puff-3 {
	width: 60rpx;
	height: 60rpx;
	top: -20rpx;
	left: 220rpx;
}

.cloud-puff-4 {
	width: 75rpx;
	height: 75rpx;
	top: -30rpx;
	left: 130rpx;
}

.cloud-content {
	position: absolute;
	display: flex;
	flex-direction: column;
	align-items: center;
	z-index: 1;
}

.ice-icon {
	width: 80rpx;
	height: 80rpx;
	border-radius: 16rpx;
	margin-bottom: 10rpx;
}

.cloud-text {
	font-size: 28rpx;
	font-weight: bold;
	color: #333;
}

.cloud-hint {
	font-size: 22rpx;
	color: #666;
	margin-top: 4rpx;
}

.level-item.hidden-by-cloud {
	display: none;
}

/* 回到当前关卡按钮 */
.scroll-to-current-btn {
	position: fixed;
	bottom: 60rpx;
	right: 30rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	width: 120rpx;
	height: 120rpx;
	background: linear-gradient(135deg, #4CAF50, #66BB6A);
	border-radius: 50%;
	box-shadow: 0 8rpx 30rpx rgba(76, 175, 80, 0.5);
	border: 6rpx solid #fff;
	z-index: 100;
	opacity: 0;
	transform: scale(0.8);
	pointer-events: none;
	transition: all 0.3s ease;
}

.scroll-to-current-btn.btn-visible {
	opacity: 1;
	transform: scale(1);
	pointer-events: auto;
}

.scroll-btn-icon {
	font-size: 40rpx;
	color: #fff;
	font-weight: bold;
}

.scroll-btn-text {
	font-size: 18rpx;
	color: #fff;
	margin-top: 4rpx;
	font-weight: bold;
}</style>

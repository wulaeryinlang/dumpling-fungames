<template>
	<view class="game-container">
		<!-- 背景图片 -->
		<image class="bg-image" src="/static/IMG_20260616_204054.jpg" mode="aspectFill"></image>
		<!-- 暗色渐变遮罩，统一主题氛围 -->
		<view class="bg-overlay"></view>
		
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
						<view class="cloud-badge">
							<image class="ice-icon" src="/static/icon/123.png" mode="aspectFill" />
							<view class="cloud-lock">🔒</view>
						</view>
						<view class="cloud-text">通关 15 关解锁</view>
						<view class="cloud-hint">点击了解新效果</view>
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

		<!-- 薄荷团子说明弹窗 -->
		<view v-if="showIceModal" class="modal-overlay" @tap="closeIceModal">
			<view class="modal-content ice-modal-content" @tap.stop>
				<view class="ice-modal-header">
					<image class="ice-modal-icon" src="/static/icon/123.png" mode="aspectFill" />
					<view class="modal-title">薄荷团子说明</view>
				</view>
				<view class="modal-body">
					<text class="ice-modal-text">薄荷团子是一种特殊团子，它固定不动，无法参与消除。只有当旁边有团子消除时，薄荷才会一起消失。</text>
				</view>
				<view class="modal-footer">
					<button class="btn-play" @tap="closeIceModal">知道了</button>
				</view>
			</view>
		</view>
	</view>
	<tab-bar></tab-bar>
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
			showIceModal: false,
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
			this.showIceModal = true
		},

		closeIceModal() {
			this.showIceModal = false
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
	background: linear-gradient(160deg, #1a1a2e 0%, #16213e 48%, #0f3460 100%);
}

.bg-image {
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	z-index: 0;
}

.bg-overlay {
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	z-index: 0;
	background:
		radial-gradient(circle at 85% 8%, rgba(244, 147, 251, 0.16) 0%, transparent 45%),
		radial-gradient(circle at 10% 80%, rgba(76, 194, 196, 0.1) 0%, transparent 45%),
		linear-gradient(160deg, rgba(26, 26, 46, 0.82) 0%, rgba(22, 33, 62, 0.86) 48%, rgba(15, 52, 96, 0.9) 100%);
}

.header {
	padding: calc(36rpx + env(safe-area-inset-top)) 30rpx 36rpx;
	text-align: center;
	background: rgba(20, 24, 44, 0.55);
	backdrop-filter: blur(20rpx);
	-webkit-backdrop-filter: blur(20rpx);
	border-bottom: 1rpx solid rgba(255, 255, 255, 0.12);
	position: sticky;
	top: 0;
	z-index: 10;
	flex-shrink: 0;
}

.title {
	font-size: 44rpx;
	font-weight: bold;
	background: linear-gradient(135deg, #ffd166, #f093fb, #a66bff);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.subtitle {
	font-size: 28rpx;
	color: rgba(255, 255, 255, 0.7);
	margin-top: 10rpx;
}

.levels-container {
	flex: 1;
	position: relative;
	z-index: 1;
	padding: 0 40rpx calc(120rpx + env(safe-area-inset-bottom));
}

.levels-grid {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	row-gap:80rpx;
	column-gap: 30rpx;
	max-width: 600rpx;
	margin: 0 auto;
	padding: 60rpx 0 calc(160rpx + env(safe-area-inset-bottom));
}

/* 宽屏适配见样式末尾 */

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
	background: rgba(255, 255, 255, 0.12);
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
	box-shadow: 0 4rpx 20rpx rgba(0,0,0,0.35);
	border: 4rpx solid rgba(255, 255, 255, 0.35);
}

.level-icon {
	width: 80rpx;
	height: 80rpx;
	border-radius: 50%;
}

.level-text {
	font-size: 32rpx;
	font-weight: bold;
	color: #fff;
	margin-top: 10rpx;
	text-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.6);
}

.level-stars {
	display: flex;
	gap: 4rpx;
	margin-top: 6rpx;
}

.level-star {
	font-size: 24rpx;
	color: rgba(255, 255, 255, 0.3);
}

.level-star-active {
	color: #ffd166;
	text-shadow: 0 0 8rpx rgba(255, 209, 102, 0.6);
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
	background: rgba(10, 12, 26, 0.6);
	backdrop-filter: blur(6rpx);
	-webkit-backdrop-filter: blur(6rpx);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1000;
	padding: 40rpx;
	box-sizing: border-box;
}

.modal-content {
	background:
		radial-gradient(circle at 90% 0%, rgba(244, 147, 251, 0.14) 0%, transparent 45%),
		rgba(26, 30, 52, 0.96);
	backdrop-filter: blur(24rpx);
	-webkit-backdrop-filter: blur(24rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.16);
	border-radius: 32rpx;
	width: 100%;
	max-width: 620rpx;
	overflow: hidden;
	animation: modalShow 0.3s ease;
	box-sizing: border-box;
	box-shadow: 0 30rpx 80rpx rgba(0, 0, 0, 0.55);
}

@keyframes modalShow {
	from { transform: scale(0.85) translateY(20rpx); opacity: 0; }
	to { transform: scale(1) translateY(0); opacity: 1; }
}

.modal-header {
	background:
		radial-gradient(circle at 80% 20%, rgba(255,255,255,0.12) 0%, transparent 45%),
		linear-gradient(135deg, #667eea, #764ba2);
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

.status-completed { background: rgba(66, 165, 245, 0.85); }
.status-current { background: linear-gradient(135deg, #ffd166, #ffa000); color: #3a2c00; }
.status-next { background: rgba(102, 187, 106, 0.85); }
.status-locked { background: rgba(255, 255, 255, 0.25); }

.modal-body {
	padding: 20rpx 40rpx;
}

.info-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 24rpx 0;
	border-bottom: 1rpx solid rgba(255, 255, 255, 0.1);
}

.info-label {
	font-size: 28rpx;
	color: rgba(255, 255, 255, 0.6);
}

.info-value {
	font-size: 30rpx;
	font-weight: bold;
	color: rgba(255, 255, 255, 0.9);
}

.modal-footer {
	padding: 20rpx 40rpx 40rpx;
	display: flex;
	flex-direction: column;
	gap: 20rpx;
}

.btn-play {
	height: 88rpx;
	line-height: 88rpx;
	background: linear-gradient(135deg, #667eea, #a66bff);
	color: #fff;
	font-size: 32rpx;
	font-weight: bold;
	border-radius: 44rpx;
	box-shadow: 0 10rpx 28rpx rgba(102, 126, 234, 0.4);
}

.btn-play[disabled] {
	background: rgba(255, 255, 255, 0.12);
	color: rgba(255, 255, 255, 0.4);
	box-shadow: none;
}

.btn-close {
	height: 80rpx;
	line-height: 80rpx;
	background: rgba(255, 255, 255, 0.1);
	border: 1rpx solid rgba(255, 255, 255, 0.2);
	color: rgba(255, 255, 255, 0.85);
	font-size: 28rpx;
	border-radius: 40rpx;
}

.btn-play::after,
.btn-close::after {
	border: none;
}

/* 薄荷团子说明弹窗 */
.ice-modal-content {
	text-align: center;
}

.ice-modal-header {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 48rpx 40rpx 20rpx;
}

.ice-modal-icon {
	width: 110rpx;
	height: 110rpx;
	border-radius: 24rpx;
	margin-bottom: 20rpx;
	box-shadow: 0 8rpx 24rpx rgba(78, 205, 196, 0.4);
}

.ice-modal-header .modal-title {
	font-size: 36rpx;
}

.ice-modal-text {
	font-size: 28rpx;
	color: rgba(255, 255, 255, 0.72);
	line-height: 1.8;
}

/* 更多模式按钮 */
.more-mode-btn {
	position: fixed;
	bottom: 236rpx;
	left: 24rpx;
	width: 96rpx;
	padding: 14rpx 0 12rpx;
	background: linear-gradient(135deg, #FF9800, #FFC107);
	border-radius: 48rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-shadow: 0 8rpx 30rpx rgba(255, 152, 0, 0.5);
	border: 3rpx solid rgba(255, 255, 255, 0.35);
	box-sizing: content-box;
	z-index: 100;
	animation: morePulse 2s ease-in-out infinite;
}

@keyframes morePulse {
	0%, 100% { transform: scale(1); }
	50% { transform: scale(1.05); }
}

.more-icon {
	font-size: 40rpx;
	color: #fff;
	font-weight: bold;
	line-height: 1;
}

.more-text {
	font-size: 18rpx;
	color: #fff;
	margin-top: 6rpx;
	font-weight: bold;
	line-height: 1.2;
}

/* 无尽模式按钮 */
.endless-mode-btn {
	position: fixed;
	bottom: 180rpx;
	left: 24rpx;
	width: 96rpx;
	padding: 14rpx 0 12rpx;
	background: linear-gradient(135deg, #9C27B0, #E040FB);
	border-radius: 48rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-shadow: 0 8rpx 30rpx rgba(156, 39, 176, 0.5);
	border: 3rpx solid rgba(255, 255, 255, 0.35);
	box-sizing: content-box;
	z-index: 100;
	animation: endlessPulse 2s ease-in-out infinite;
}

@keyframes endlessPulse {
	0%, 100% { transform: scale(1); }
	50% { transform: scale(1.05); }
}

.endless-icon {
	font-size: 40rpx;
	color: #fff;
	font-weight: bold;
	line-height: 1;
}

.endless-text {
	font-size: 18rpx;
	color: #fff;
	margin-top: 6rpx;
	line-height: 1.2;
}

.cloud-divider {
	grid-column: 1 / -1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 14rpx;
	margin: 8rpx 0;
	padding: 36rpx 24rpx;
	border-radius: 28rpx;
	background:
		radial-gradient(circle at 85% 0%, rgba(78, 205, 196, 0.14) 0%, transparent 55%),
		rgba(255, 255, 255, 0.06);
	backdrop-filter: blur(14rpx);
	-webkit-backdrop-filter: blur(14rpx);
	border: 2rpx dashed rgba(255, 255, 255, 0.28);
	transition: all 0.5s ease;
	position: relative;
	z-index: 20;
	overflow: hidden;
	box-sizing: border-box;
}

.cloud-divider:active {
	transform: scale(0.97);
}

.cloud-divider.cloud-hidden {
	opacity: 0;
	height: 0;
	padding: 0;
	margin: 0;
	border-width: 0;
	overflow: hidden;
	pointer-events: none;
}

.cloud-badge {
	position: relative;
	width: 120rpx;
	height: 120rpx;
}

.ice-icon {
	width: 120rpx;
	height: 120rpx;
	border-radius: 50%;
	border: 4rpx solid rgba(255, 255, 255, 0.35);
	box-sizing: border-box;
	box-shadow: 0 8rpx 24rpx rgba(78, 205, 196, 0.35);
	filter: brightness(0.72) saturate(0.85);
}

.cloud-lock {
	position: absolute;
	right: -8rpx;
	bottom: -8rpx;
	width: 46rpx;
	height: 46rpx;
	border-radius: 50%;
	background: linear-gradient(135deg, #ffd166, #ffa000);
	border: 3rpx solid #1a1e34;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 24rpx;
	line-height: 1;
	box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.35);
}

.cloud-text {
	font-size: 30rpx;
	font-weight: bold;
	color: #fff;
	letter-spacing: 1rpx;
}

.cloud-hint {
	font-size: 22rpx;
	color: #4ecdc4;
	animation: hintPulse 2s ease-in-out infinite;
}

@keyframes hintPulse {
	0%, 100% { opacity: 0.55; }
	50% { opacity: 1; }
}

.level-item.hidden-by-cloud {
	display: none;
}

/* 回到当前关卡按钮 */
.scroll-to-current-btn {
	position: fixed;
	bottom: 150rpx;
	right: 30rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	width: 120rpx;
	height: 120rpx;
	background: linear-gradient(135deg, #667eea, #a66bff);
	border-radius: 50%;
	box-shadow: 0 8rpx 30rpx rgba(102, 126, 234, 0.5);
	border: 4rpx solid rgba(255, 255, 255, 0.35);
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
}

/* 宽屏（PC浏览器）：直接把头部和滚动区宿主约束为 480px 居中列，
   不依赖 scroll-view 内部内容的居中（其内部为绝对定位层，margin:auto 不可靠）。
   此块必须放在所有基础样式之后。 */
@media screen and (min-width: 520px) {
	.header {
		width: 100%;
		max-width: 480px;
		margin: 0 auto;
		border-radius: 0 0 24rpx 24rpx;
		flex-shrink: 0;
	}

	.levels-container {
		width: 100%;
		max-width: 480px;
		margin: 0 auto;
	}

	.levels-grid {
		max-width: 100%;
	}

	.more-mode-btn {
		left: calc(50% - 312px);
		bottom: 150px;
		width: 60px;
		padding: 10px 0 8px;
	}

	.endless-mode-btn {
		left: calc(50% - 312px);
		bottom: 70px;
		width: 60px;
		padding: 10px 0 8px;
	}

	.more-icon,
	.endless-icon {
		font-size: 24px;
	}

	.more-text,
	.endless-text {
		font-size: 11px;
		margin-top: 4px;
	}

	.scroll-to-current-btn {
		right: calc(50% - 312px);
		bottom: 76px;
		width: 60px;
		height: 60px;
	}

	.scroll-btn-icon {
		font-size: 20px;
	}

	.scroll-btn-text {
		font-size: 11px;
		margin-top: 2px;
	}

	.modal-content {
		max-width: 400px;
	}
}
</style>

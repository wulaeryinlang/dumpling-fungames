<template>
	<view class="level-container">
	 <view class="page-inner">
		<!-- 顶部信息栏 -->
		<view class="header">
			<view class="pause-btn" @tap="openPause">⏸</view>
			<view class="level-title">{{ gameMode === 'endless' ? '无尽模式' : `第 ${levelIndex + 1} 关` }}</view>
			<view class="target" v-if="gameMode === 'endless'">限时挑战</view>
			<view class="target" v-else></view>
		</view>

		<!-- 无尽模式分数显示 -->
		<view v-if="gameMode === 'endless'" class="score-board">
			<view class="current-score">{{ score }}</view>
			<view class="score-label">当前得分</view>
			<view class="steps-info" :class="{ 'time-warning': timeLeft <= 10 }">
				时间: {{ timeLeft }}s
			</view>
		</view>

		<!-- 目标进度 -->
		<view v-if="gameMode !== 'endless'" class="target-progress">
			<view class="target-cards">
				<view class="target-card" :class="{ 'is-done': eliminatedCount >= targetCount }">
					<image class="card-icon" :src="getIconSrc(targetColor)" mode="aspectFill" />
					<view class="card-count">{{ Math.max(targetCount - eliminatedCount, 0) }}</view>
					<view class="card-check" v-if="eliminatedCount >= targetCount">✓</view>
				</view>
				<view v-if="iceCount > 0" class="target-card" :class="{ 'is-done': eliminatedIceCount >= iceCount }">
					<image class="card-icon" src="/static/icon/123.png" mode="aspectFill" />
					<view class="card-count">{{ Math.max(iceCount - eliminatedIceCount, 0) }}</view>
					<view class="card-check" v-if="eliminatedIceCount >= iceCount">✓</view>
				</view>
				<view class="target-card steps-card">
					<view class="card-num">{{ Math.max(maxSteps - currentSteps, 0) }}</view>
					<view class="card-label">剩余步数</view>
				</view>
			</view>
		</view>

		<!-- 得分 + 星星进度条 -->
		<view v-if="gameMode !== 'endless'" class="stars-progress">
			<view class="score-side">
				<view class="side-score">{{ score }}</view>
				<view class="side-label">当前得分</view>
			</view>
			<view class="stars-main">
				<view class="stars-row">
					<view
						v-for="n in 3"
						:key="n"
						class="star-item"
						:class="{ 'star-active': score >= (levels[levelIndex]?.starThresholds?.[n - 1] || 0) }"
					>
						<text class="star-icon">★</text>
						<text class="star-require">{{ levels[levelIndex]?.starThresholds?.[n - 1] || 0 }}</text>
					</view>
				</view>
				<view class="score-progress-bg">
					<view
						class="score-progress-fill"
						:style="{ width: Math.min((score / (levels[levelIndex]?.starThresholds?.[2] || 1)) * 100, 100) + '%' }"
					></view>
				</view>
			</view>
		</view>

		<!-- 游戏棋盘 -->
		<view class="game-board" :style="boardStyle">
			<view 
				v-for="(cell, index) in board" 
				:key="index"
				class="cell"
				:class="[
					{ 
						'selected': selectedIndex === index, 
						'matched': cell.matched, 
						'hint': hintIndices.includes(index), 
						'hover': hoverIndex === index,
						'special-horizontal': cell.special === 'horizontal',
						'special-vertical': cell.special === 'vertical',
						'special-color': cell.special === 'color_clear',
						'ice': cell.ice
					}
				]"
				:style="getCellStyle(index)"
				@tap="handleCellTap(index)"
				@mouseenter="handleMouseEnter(index)"
				@mouseleave="handleMouseLeave"
			>
				<image 
					class="cell-icon" 
					:src="cell.ice ? '/static/icon/123.png' : getIconSrc(cell.color)" 
					mode="aspectFill"
				/>
				<view v-if="cell.special" class="special-indicator">
					<text class="special-icon">
						{{ cell.special === 'horizontal' ? '⟷' : cell.special === 'vertical' ? '⟹' : '✦' }}
					</text>
				</view>
			</view>
		</view>

		<!-- 提示按钮 -->
		<view class="controls">
			<button class="btn-hint" @tap="showHint">💡 提示</button>
		</view>
	 </view>

		<!-- 暂停弹窗 -->
		<view v-if="showPauseModal" class="modal-overlay">
			<view class="modal-content">
				<view class="pause-icon">⏸</view>
				<view class="pause-title">已暂停</view>
				<view class="modal-buttons pause-buttons">
					<button class="btn-pause btn-home" @tap="pauseGoHome">主页</button>
					<button class="btn-pause btn-restart" @tap="pauseRestart">重开</button>
					<button class="btn-pause btn-continue" @tap="resumeGame">继续</button>
				</view>
			</view>
		</view>

		<!-- 通关弹窗 -->
		<view v-if="showWinModal" class="modal-overlay">
			<view class="modal-content">
				<view class="win-icon">🎉</view>
				<view class="win-title">恭喜通关!</view>
				<view class="win-stars">
					<text
						v-for="n in 3"
						:key="n"
						class="result-star"
						:class="{ 'result-star-active': n <= stars }"
					>★</text>
				</view>
				<view class="win-info">
					<view class="info-item">
						<text class="label">关卡</text>
						<text class="value">第 {{ levelIndex + 1 }} 关</text>
					</view>
					<view class="info-item">
						<text class="label">得分</text>
						<text class="value">{{ score }}分</text>
					</view>
					<view class="info-item">
						<text class="label">消除</text>
						<text class="value">{{ eliminatedCount }}/{{ targetCount }}</text>
					</view>
				</view>
				<view class="modal-buttons">
					<button v-if="levelIndex < levels.length - 1" class="btn-next" @tap="nextLevel">下一关 →</button>
					<button class="btn-back" @tap="goBack">返回主页</button>
				</view>
			</view>
		</view>

		<!-- 失败弹窗 -->
		<view v-if="showLoseModal" class="modal-overlay">
			<view class="modal-content">
				<view class="lose-icon">😢</view>
				<view class="lose-title">未达到目标</view>
				<view class="lose-info">消除进度: {{ eliminatedCount }} / {{ targetCount }}</view>
				<view class="modal-buttons">
					<button class="btn-retry" @tap="restartLevel">再试一次</button>
					<button class="btn-back" @tap="goBack">返回主页</button>
				</view>
			</view>
		</view>

		<!-- 无尽模式结果弹窗 -->
		<view v-if="showEndlessModal" class="modal-overlay">
			<view class="modal-content">
				<view class="endless-icon">⏰</view>
				<view class="endless-title">时间到!</view>
				<view class="endless-info">
					<view class="info-item">
						<text class="label">最终得分</text>
						<text class="value">{{ score }}分</text>
					</view>
				</view>
				<view class="modal-buttons">
					<button class="btn-retry" @tap="restartEndless">再来一局</button>
					<button class="btn-back" @tap="goBack">返回主页</button>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import db from '@/utils/db.js'

// 图标图片路径
const ICON_IMAGES = [
	'/static/icon/IMG_20260616_204156.png',
	'/static/icon/IMG_20260616_204216.png',
	'/static/icon/IMG_20260701_132913.png',
	'/static/icon/IMG_20260616_204249.png'
]

// 颜色名称到索引的映射（只使用前4种颜色）
const COLOR_MAP = {
	'red': 0,
	'blue': 1,
	'green': 2,
	'yellow': 3
}

export default {
	data() {
		return {
			levelIndex: 0,
			board: [],
			boardSize: { rows: 8, cols: 8 },
			selectedIndex: -1,
			score: 0,
			targetScore: 1000,
			availableColors: 4,
			showWinModal: false,
			showLoseModal: false,
			showEndlessModal: false,
			showPauseModal: false,
			isProcessing: false,
			hintIndices: [],
			hoverIndex: -1,
			targetColor: 'red',
			targetCount: 15,
			levels: [
				{ targetColor: 'red', targetCount: 12, colors: 4, maxSteps: 38, starThresholds: [200, 400, 600], iceCount: 0 },
				{ targetColor: 'blue', targetCount: 14, colors: 4, maxSteps: 39, starThresholds: [250, 500, 800], iceCount: 0 },
				{ targetColor: 'green', targetCount: 15, colors: 4, maxSteps: 39, starThresholds: [300, 600, 900], iceCount: 0 },
				{ targetColor: 'yellow', targetCount: 16, colors: 4, maxSteps: 40, starThresholds: [350, 700, 1000], iceCount: 0 },
				{ targetColor: 'red', targetCount: 18, colors: 4, maxSteps: 41, starThresholds: [400, 800, 1200], iceCount: 0 },
				{ targetColor: 'blue', targetCount: 20, colors: 4, maxSteps: 42, starThresholds: [450, 900, 1300], iceCount: 0 },
				{ targetColor: 'green', targetCount: 22, colors: 4, maxSteps: 43, starThresholds: [500, 1000, 1400], iceCount: 0 },
				{ targetColor: 'yellow', targetCount: 24, colors: 4, maxSteps: 43, starThresholds: [550, 1100, 1500], iceCount: 0 },
				{ targetColor: 'red', targetCount: 26, colors: 4, maxSteps: 44, starThresholds: [600, 1200, 1600], iceCount: 0 },
				{ targetColor: 'blue', targetCount: 28, colors: 4, maxSteps: 44, starThresholds: [650, 1300, 1700], iceCount: 0 },
				{ targetColor: 'green', targetCount: 30, colors: 4, maxSteps: 44, starThresholds: [700, 1400, 1800], iceCount: 0 },
				{ targetColor: 'yellow', targetCount: 32, colors: 4, maxSteps: 44, starThresholds: [750, 1500, 1900], iceCount: 0 },
				{ targetColor: 'red', targetCount: 34, colors: 4, maxSteps: 44, starThresholds: [800, 1600, 2000], iceCount: 0 },
				{ targetColor: 'blue', targetCount: 36, colors: 4, maxSteps: 44, starThresholds: [850, 1700, 2000], iceCount: 0 },
				{ targetColor: 'green', targetCount: 38, colors: 4, maxSteps: 44, starThresholds: [900, 1800, 2000], iceCount: 0 },
				{ targetColor: 'yellow', targetCount: 40, colors: 4, maxSteps: 44, starThresholds: [950, 1900, 2000], iceCount: 4 },
				{ targetColor: 'red', targetCount: 42, colors: 4, maxSteps:46, starThresholds: [1000, 2000, 2200], iceCount: 5 },
				{ targetColor: 'blue', targetCount: 44, colors: 4, maxSteps: 46, starThresholds: [1050, 2100, 2300], iceCount: 6 },
				{ targetColor: 'green', targetCount: 46, colors: 4, maxSteps: 46, starThresholds: [1100, 2200, 2400], iceCount: 6 },
				{ targetColor: 'yellow', targetCount: 48, colors: 4, maxSteps: 46, starThresholds: [1150, 2300, 2500], iceCount: 7 },
				{ targetColor: 'red', targetCount: 50, colors: 4, maxSteps: 46, starThresholds: [1200, 2400, 2600], iceCount: 8 },
				{ targetColor: 'blue', targetCount: 52, colors: 4, maxSteps: 46, starThresholds: [1250, 2500, 2700], iceCount: 8 },
				{ targetColor: 'green', targetCount: 54, colors: 4, maxSteps: 48, starThresholds: [1300, 2600, 2800], iceCount: 9 },
				{ targetColor: 'yellow', targetCount: 56, colors: 4, maxSteps: 48, starThresholds: [1350, 2700, 2900], iceCount: 9 },
				{ targetColor: 'red', targetCount: 58, colors: 4, maxSteps: 48, starThresholds: [1400, 2800, 3000], iceCount: 10 },
				{ targetColor: 'blue', targetCount: 60, colors: 4, maxSteps: 48, starThresholds: [1450, 2900, 3100], iceCount: 10 },
				{ targetColor: 'green', targetCount: 62, colors: 4, maxSteps: 48, starThresholds: [1500, 3000, 3200], iceCount: 11 },
				{ targetColor: 'yellow', targetCount: 64, colors: 4, maxSteps: 48, starThresholds: [1550, 3100, 3300], iceCount: 11 },
				{ targetColor: 'red', targetCount: 66, colors: 4, maxSteps: 50, starThresholds: [1600, 3200, 3400], iceCount: 12 },
				{ targetColor: 'blue', targetCount: 68, colors: 4, maxSteps: 50, starThresholds: [1650, 3300, 3500], iceCount: 12 }
			],
			currentSteps: 0,
			gameMode: 'normal',
			timeLeft: 60,
			timer: null,
			eliminatedCount: 0,
			stars: 0,
			iceCount: 0,
			eliminatedIceCount: 0,
			isEndgameProcessing: false,
			bgm: null,
			moneySound: null
		}
	},
	computed: {
		boardStyle() {
			const { rows, cols } = this.boardSize
			return {
				display: 'grid',
				gridTemplateColumns: `repeat(${cols}, 1fr)`,
				gridTemplateRows: `repeat(${rows}, 1fr)`
			}
		}
	},
	onLoad(options) {
			// 暂停全局背景音乐
			if (uni.$bgm) {
				uni.$bgm.pause()
			}

			// 创建关卡背景音乐
			this.bgm = uni.createInnerAudioContext()
			this.bgm.src = '/static/bgm/愿戴荣光坠入天渊.m4a'
			this.bgm.loop = true
			this.bgm.volume = 0.5
			this.bgm.play()

			// 创建消除音效
			this.moneySound = uni.createInnerAudioContext()
			this.moneySound.src = '/static/bgm/money.mp3'
			this.moneySound.volume = 0.6

			if (options.mode === 'endless') {
				this.gameMode = 'endless'
				this.targetScore = 0
				this.availableColors = 4
				this.maxSteps = 9999
				this.timeLeft = 60
			} else if (options.level !== undefined) {
				this.levelIndex = parseInt(options.level)

				// 检查关卡是否解锁
				const maxCompletedLevel = uni.getStorageSync('match3_max_level')
				const maxUnlocked = maxCompletedLevel > 0 ? maxCompletedLevel + 1 : 1
				if (this.levelIndex > maxUnlocked) {
					uni.showToast({ title: '该关卡未解锁', icon: 'none' })
					setTimeout(() => {
						uni.navigateBack()
					}, 1500)
					return
				}

				const level = this.levels[this.levelIndex]
				this.targetColor = level.targetColor
				this.targetCount = level.targetCount
				this.availableColors = level.colors
				this.maxSteps = level.maxSteps
				this.iceCount = level.iceCount || 0
				this.eliminatedIceCount = 0
			}
			this.initBoard()
		},
	onShow() {
		if (this.gameMode === 'endless' && !this.showPauseModal) {
			this.startTimer()
		}
	},
	onHide() {
		this.stopTimer()
	},
	onUnload() {
			this.stopTimer()
			this.stopBgm()
		},
	methods: {
		startTimer() {
			this.stopTimer()
			this.timer = setInterval(() => {
				this.timeLeft--
				if (this.timeLeft <= 0) {
					this.stopTimer()
					this.showEndlessResult()
				}
			}, 1000)
		},

		stopTimer() {
			if (this.timer) {
				clearInterval(this.timer)
				this.timer = null
			}
		},

		// 获取图标路径
		getIconSrc(color) {
			const index = COLOR_MAP[color] || 0
			// 根据可用颜色数循环使用图标
			const iconIndex = index % ICON_IMAGES.length
			return ICON_IMAGES[iconIndex]
		},

		// 获取单元格样式
		getCellStyle(index) {
			const { cols } = this.boardSize
			const row = Math.floor(index / cols)
			const col = index % cols
			return {
				transitionDelay: `${(row + col) * 20}ms`
			}
		},

		// 初始化棋盘
		initBoard() {
			const { rows, cols } = this.boardSize
			const availableIcons = Math.min(this.availableColors, ICON_IMAGES.length)
			const colors = Object.keys(COLOR_MAP).slice(0, availableIcons)
			
			this.board = []
			for (let i = 0; i < rows * cols; i++) {
				this.board.push({
					color: colors[Math.floor(Math.random() * colors.length)],
					matched: false,
					special: null,
					specialDir: null,
					ice: false
				})
			}
			
			this.placeIceBlocks()
			this.removeInitialMatches()
			this.score = 0
			this.eliminatedCount = 0
			this.eliminatedIceCount = 0
			this.stars = 0
			this.showWinModal = false
			this.showLoseModal = false
		},

		placeIceBlocks() {
			if (this.iceCount <= 0) return
			
			const { rows, cols } = this.boardSize
			const totalCells = rows * cols
			const availableIndices = []
			
			for (let i = 0; i < totalCells; i++) {
				const row = Math.floor(i / cols)
				const col = i % cols
				if (row > 0 && row < rows - 1 && col > 0 && col < cols - 1) {
					availableIndices.push(i)
				}
			}
			
			for (let i = 0; i < this.iceCount && availableIndices.length > 0; i++) {
				const randomIndex = Math.floor(Math.random() * availableIndices.length)
				const cellIndex = availableIndices[randomIndex]
				this.board[cellIndex].ice = true
				availableIndices.splice(randomIndex, 1)
			}
		},

		// 移除初始三连
		removeInitialMatches() {
			let hasMatches = true
			while (hasMatches) {
				const matches = this.findMatches()
				if (matches.length === 0) {
					hasMatches = false
				} else {
					const availableIcons = Math.min(this.availableColors, ICON_IMAGES.length)
					const colors = Object.keys(COLOR_MAP).slice(0, availableIcons)
					matches.forEach(index => {
						this.board[index].color = colors[Math.floor(Math.random() * colors.length)]
					})
				}
			}
		},

		// 处理单元格点击
		handleCellTap(index) {
			if (this.isProcessing || this.showWinModal || this.showLoseModal || this.showPauseModal) return
			if (this.board[index].ice) return

			// 清除提示
			this.hintIndices = []

			if (this.selectedIndex === -1) {
				this.selectedIndex = index
			} else if (this.selectedIndex === index) {
				this.selectedIndex = -1
			} else {
				if (this.canSwap(this.selectedIndex, index)) {
					this.swapCells(this.selectedIndex, index)
				}
				this.selectedIndex = -1
			}
		},

		// 检查是否可以交换
		canSwap(index1, index2) {
			if (this.board[index1].ice || this.board[index2].ice) return false
			const { cols } = this.boardSize
			const row1 = Math.floor(index1 / cols)
			const col1 = index1 % cols
			const row2 = Math.floor(index2 / cols)
			const col2 = index2 % cols
			return Math.abs(row1 - row2) + Math.abs(col1 - col2) === 1
		},

		// 交换单元格
		async swapCells(index1, index2) {
			this.isProcessing = true

			const cell1 = this.board[index1]
			const cell2 = this.board[index2]

			if (cell1.special && cell2.special) {
				await this.triggerSpecialCombo(index1, index2)
				this.isProcessing = false
				return
			}

			const { cols } = this.boardSize
			const row1 = Math.floor(index1 / cols)
			const col1 = index1 % cols
			const row2 = Math.floor(index2 / cols)
			const col2 = index2 % cols

			let swapDir = null
			if (row1 === row2) {
				swapDir = 'horizontal'
			} else {
				swapDir = 'vertical'
			}

			const temp = { ...this.board[index1] }
			this.board[index1] = { ...this.board[index2] }
			this.board[index2] = temp

			const matches = this.findMatches()
				if (matches.length > 0) {
					this.currentSteps++
					if (this.gameMode !== 'endless' && this.currentSteps >= this.maxSteps && this.eliminatedCount < this.targetCount) {
						this.showLoseModal = true
						this.isProcessing = false
						return
					}
					await this.processMatches(index1, index2, swapDir)
				} else {
				await this.delay(200)
				const temp2 = { ...this.board[index1] }
				this.board[index1] = { ...this.board[index2] }
				this.board[index2] = temp2
			}

			this.isProcessing = false
		},

		// 特殊方块联动效果
		async triggerSpecialCombo(index1, index2) {
			const cell1 = this.board[index1]
			const cell2 = this.board[index2]
			const { rows, cols } = this.boardSize
			const comboMatches = [index1, index2]
			let score = 0

			if (cell1.special === 'horizontal') {
				const row = Math.floor(index1 / cols)
				for (let c = 0; c < cols; c++) {
					const ci = row * cols + c
					if (!comboMatches.includes(ci)) {
						this.board[ci].matched = true
						comboMatches.push(ci)
						score += 10
					}
				}
			} else if (cell1.special === 'vertical') {
				const col = index1 % cols
				for (let r = 0; r < rows; r++) {
					const ci = r * cols + col
					if (!comboMatches.includes(ci)) {
						this.board[ci].matched = true
						comboMatches.push(ci)
						score += 10
					}
				}
			} else if (cell1.special === 'color_clear') {
				const targetColor = cell1.color
				for (let r = 0; r < rows; r++) {
					for (let c = 0; c < cols; c++) {
						const ci = r * cols + c
						if (!comboMatches.includes(ci) && this.board[ci].color === targetColor) {
							this.board[ci].matched = true
							comboMatches.push(ci)
							score += 10
						}
					}
				}
			}

			if (cell2.special === 'horizontal') {
				const row = Math.floor(index2 / cols)
				for (let c = 0; c < cols; c++) {
					const ci = row * cols + c
					if (!comboMatches.includes(ci)) {
						this.board[ci].matched = true
						comboMatches.push(ci)
						score += 10
					}
				}
			} else if (cell2.special === 'vertical') {
				const col = index2 % cols
				for (let r = 0; r < rows; r++) {
					const ci = r * cols + col
					if (!comboMatches.includes(ci)) {
						this.board[ci].matched = true
						comboMatches.push(ci)
						score += 10
					}
				}
			} else if (cell2.special === 'color_clear') {
				const targetColor = cell2.color
				for (let r = 0; r < rows; r++) {
					for (let c = 0; c < cols; c++) {
						const ci = r * cols + c
						if (!comboMatches.includes(ci) && this.board[ci].color === targetColor) {
							this.board[ci].matched = true
							comboMatches.push(ci)
							score += 10
						}
					}
				}
			}

			this.score += score

			this.board[index1].matched = true
			this.board[index2].matched = true

			// 统计目标颜色消除数量
			if (this.gameMode !== 'endless') {
				comboMatches.forEach(index => {
					if (this.board[index] && this.board[index].color === this.targetColor) {
						this.eliminatedCount++
					}
				})
			}

			await this.delay(300)
			this.removeAndDrop(comboMatches)
			await this.delay(300)

			await this.processMatches()
		},

		// 查找匹配组（识别独立的连续匹配）
		findMatchGroups() {
			const { rows, cols } = this.boardSize
			const matchGroups = []
			const processed = new Set()

			// 横向查找匹配组
			for (let row = 0; row < rows; row++) {
				let col = 0
				while (col < cols) {
					const index = row * cols + col
					if (this.board[index].ice) {
						col++
						continue
					}
					const startCol = col
					const color = this.board[row * cols + col].color
					while (col < cols && !this.board[row * cols + col].ice && this.board[row * cols + col].color === color) {
						col++
					}
					const matchLength = col - startCol
					if (matchLength >= 3) {
						const group = []
						for (let c = startCol; c < col; c++) {
							group.push(row * cols + c)
							processed.add(row * cols + c)
						}
						matchGroups.push(group)
					}
				}
			}

			// 纵向查找匹配组
			for (let col = 0; col < cols; col++) {
				let row = 0
				while (row < rows) {
					const index = row * cols + col
					if (this.board[index].ice) {
						row++
						continue
					}
					const startRow = row
					const color = this.board[row * cols + col].color
					while (row < rows && !this.board[row * cols + col].ice && this.board[row * cols + col].color === color) {
						row++
					}
					const matchLength = row - startRow
					if (matchLength >= 3) {
						const group = []
						for (let r = startRow; r < row; r++) {
							const index = r * cols + col
							group.push(index)
							processed.add(index)
						}
						matchGroups.push(group)
					}
				}
			}

			return matchGroups
		},

		// 计算单个匹配组的分数
		calculateScore(matchLength) {
			if (matchLength === 3) return 30
			if (matchLength === 4) return 50
			if (matchLength === 5) return 100
			if (matchLength > 5) return 100 + (matchLength - 5) * 20
			return 0
		},

		// 查找所有匹配（返回所有匹配格子的索引）
		findMatches() {
			const matchGroups = this.findMatchGroups()
			const matches = new Set()
			matchGroups.forEach(group => {
				group.forEach(index => matches.add(index))
			})
			return Array.from(matches)
		},

		// 处理匹配
		async processMatches(swappedIndex1 = null, swappedIndex2 = null, swapDir = null) {
			let hasMatches = true
			let isFirstRound = true
			
			while (hasMatches) {
				const matchGroups = this.findMatchGroups()
				if (matchGroups.length === 0) {
					hasMatches = false
					continue
				}

				let roundScore = 0
				const specialBlocks = []
				const extraMatches = []
				const triggeredSpecials = []

				const canCreateSpecial = swapDir !== null && isFirstRound

				matchGroups.forEach(group => {
					if (group.length === 4 && canCreateSpecial) {
						if ((swappedIndex1 !== null && group.includes(swappedIndex1)) ||
							(swappedIndex2 !== null && group.includes(swappedIndex2))) {
							const color = this.board[group[0]].color
							const targetIndex = group.includes(swappedIndex1) ? swappedIndex1 : swappedIndex2
							specialBlocks.push({
								index: targetIndex,
								color: color,
								dir: swapDir
							})
						}
					}

					if (group.length >= 5 && canCreateSpecial) {
						if ((swappedIndex1 !== null && group.includes(swappedIndex1)) ||
							(swappedIndex2 !== null && group.includes(swappedIndex2))) {
							const color = this.board[group[0]].color
							const targetIndex = group.includes(swappedIndex1) ? swappedIndex1 : swappedIndex2
							specialBlocks.push({
								index: targetIndex,
								color: color,
								dir: 'color_clear'
							})
						}
					}

					group.forEach(index => {
						if (this.board[index].special === 'horizontal') {
							triggeredSpecials.push(index)
							const { rows, cols } = this.boardSize
							const row = Math.floor(index / cols)
							for (let c = 0; c < cols; c++) {
								const ci = row * cols + c
								if (ci !== index) {
									this.board[ci].matched = true
									extraMatches.push(ci)
									roundScore += 10
								}
							}
						} else if (this.board[index].special === 'vertical') {
							triggeredSpecials.push(index)
							const { rows, cols } = this.boardSize
							const col = index % cols
							for (let r = 0; r < rows; r++) {
								const ci = r * cols + col
								if (ci !== index) {
									this.board[ci].matched = true
									extraMatches.push(ci)
									roundScore += 10
								}
							}
						} else if (this.board[index].special === 'color_clear') {
							triggeredSpecials.push(index)
							const targetColor = this.board[index].color
							const { rows, cols } = this.boardSize
							for (let r = 0; r < rows; r++) {
								for (let c = 0; c < cols; c++) {
									const ci = r * cols + c
									if (ci !== index && this.board[ci].color === targetColor) {
										this.board[ci].matched = true
										extraMatches.push(ci)
										roundScore += 10
									}
								}
							}
						}
					})

					roundScore += this.calculateScore(group.length)
				})
				this.score += roundScore
				this.playMoneySound()

				matchGroups.forEach(group => {
					group.forEach(index => {
						const isSpecialTarget = specialBlocks.some(b => b.index === index)
						if (!isSpecialTarget) {
							this.board[index].matched = true
						}
					})
				})

				let matches = this.findMatches()
				matches = [...new Set([...matches, ...extraMatches, ...triggeredSpecials])]

				const iceMatches = this.eliminateAdjacentIce(matches)
				matches = [...new Set([...matches, ...iceMatches])]

				if (this.gameMode !== 'endless') {
					matches.forEach(index => {
						if (this.board[index] && this.board[index].color === this.targetColor) {
							this.eliminatedCount++
						}
					})
				}

				await this.delay(300)
				this.removeAndDrop(matches)

				specialBlocks.forEach(block => {
					this.board[block.index] = {
						color: block.color,
						matched: false,
						special: block.dir,
						specialDir: block.dir,
						ice: false
					}
				})

				isFirstRound = false
				await this.delay(300)
			}

			if (this.gameMode !== 'endless') {
				this.checkWin()
			}
		},

		eliminateAdjacentIce(matches) {
			if (this.iceCount <= 0) return []

			const { rows, cols } = this.boardSize
			const iceToEliminate = []

			matches.forEach(index => {
				const neighbors = this.getNeighbors(index)
				neighbors.forEach(neighbor => {
					if (this.board[neighbor] && this.board[neighbor].ice && !iceToEliminate.includes(neighbor)) {
						iceToEliminate.push(neighbor)
					}
				})
			})

			iceToEliminate.forEach(index => {
				this.board[index].matched = true
				this.board[index].ice = false
				this.eliminatedIceCount++
				this.score += 20
			})

			return iceToEliminate
		},

		// 消除并下落（冰块作为固定障碍物，不参与下落）
		removeAndDrop(matches) {
			const { rows, cols } = this.boardSize
			const availableIcons = Math.min(this.availableColors, ICON_IMAGES.length)
			const colors = Object.keys(COLOR_MAP).slice(0, availableIcons)

			for (let col = 0; col < cols; col++) {
				// 找到该列中所有未被消除的冰块行（障碍物）
				const iceRows = []
				for (let row = 0; row < rows; row++) {
					const index = row * cols + col
					if (this.board[index].ice) {
						iceRows.push(row)
					}
				}

				// 按冰块位置将列分割成段，每段独立处理下落
				let startRow = 0
				const segments = []
				for (const iceRow of iceRows) {
					if (startRow <= iceRow - 1) {
						segments.push({ top: startRow, bottom: iceRow - 1 })
					}
					startRow = iceRow + 1
				}
				if (startRow <= rows - 1) {
					segments.push({ top: startRow, bottom: rows - 1 })
				}

				// 在每个段内处理下落与填充
				for (const seg of segments) {
					const segCells = []
					for (let row = seg.top; row <= seg.bottom; row++) {
						const index = row * cols + col
						if (!matches.includes(index)) {
							segCells.push(this.board[index])
						}
					}

					while (segCells.length < (seg.bottom - seg.top + 1)) {
						segCells.unshift({
							color: colors[Math.floor(Math.random() * colors.length)],
							matched: false,
							special: null,
							specialDir: null,
							ice: false
						})
					}

					for (let row = seg.top; row <= seg.bottom; row++) {
						const index = row * cols + col
						this.board[index] = segCells[row - seg.top]
					}
				}
			}
		},

		// 计算星星数
		calculateStars() {
			const level = this.levels[this.levelIndex]
			if (!level || !level.starThresholds) return 0
			const [s1, s2, s3] = level.starThresholds
			if (this.score >= s3) return 3
			if (this.score >= s2) return 2
			if (this.score >= s1) return 1
			return 0
		},

		// 检查是否通关
		async checkWin() {
			if (this.gameMode === 'endless') return
			if (this.isEndgameProcessing) return

			const hasIceTarget = this.iceCount > 0
			const iceCompleted = !hasIceTarget || this.eliminatedIceCount >= this.iceCount
			const colorCompleted = this.eliminatedCount >= this.targetCount

			if (colorCompleted && iceCompleted) {
				this.isEndgameProcessing = true
				await this.processEndgameSpecials()
			}
		},

		// 通关后根据剩余步数转化特殊方块并自动触发
		async processEndgameSpecials() {
			const remainingSteps = this.maxSteps - this.currentSteps

			if (remainingSteps <= 0) {
				await this.finishWin()
				return
			}

			const { rows, cols } = this.boardSize
			const specialTypes = ['horizontal', 'vertical', 'color_clear']

			// 收集所有符合条件的单元格（非冰块、非特殊、未消除）
			const eligibleIndices = []
			for (let i = 0; i < this.board.length; i++) {
				const cell = this.board[i]
				if (!cell.ice && !cell.special && !cell.matched) {
					eligibleIndices.push(i)
				}
			}

			// 随机选取剩余步数数量的方块转化为特殊方块
			const count = Math.min(remainingSteps, eligibleIndices.length)
			if (count > 0) {
				const shuffled = eligibleIndices.sort(() => Math.random() - 0.5)
				const selected = shuffled.slice(0, count)

				selected.forEach(index => {
					const randomType = specialTypes[Math.floor(Math.random() * specialTypes.length)]
					this.board[index].special = randomType
					this.board[index].specialDir = randomType
				})

				// 强制刷新视图让玩家看到转化效果
				this.board = [...this.board]
				await this.delay(500)
			}

			// 循环触发所有特殊方块效果
			let hasSpecial = true
			while (hasSpecial) {
				const specialIndices = []
				for (let i = 0; i < this.board.length; i++) {
					if (this.board[i].special) {
						specialIndices.push(i)
					}
				}

				if (specialIndices.length === 0) {
					hasSpecial = false
					continue
				}

				// 触发第一个特殊方块
				const index = specialIndices[0]
				const cell = this.board[index]
				const type = cell.special
				const comboMatches = [index]
				let roundScore = 0

				if (type === 'horizontal') {
					const row = Math.floor(index / cols)
					for (let c = 0; c < cols; c++) {
						const ci = row * cols + c
						if (!comboMatches.includes(ci)) {
							this.board[ci].matched = true
							comboMatches.push(ci)
							roundScore += 10
						}
					}
				} else if (type === 'vertical') {
					const col = index % cols
					for (let r = 0; r < rows; r++) {
						const ci = r * cols + col
						if (!comboMatches.includes(ci)) {
							this.board[ci].matched = true
							comboMatches.push(ci)
							roundScore += 10
						}
					}
				} else if (type === 'color_clear') {
					const targetColor = cell.color
					for (let r = 0; r < rows; r++) {
						for (let c = 0; c < cols; c++) {
							const ci = r * cols + c
							if (!comboMatches.includes(ci) && this.board[ci].color === targetColor) {
								this.board[ci].matched = true
								comboMatches.push(ci)
								roundScore += 10
							}
						}
					}
				}

				this.score += roundScore
				this.playMoneySound()
				this.board[index].matched = true

				// 统计目标颜色消除数量
				if (this.gameMode !== 'endless') {
					comboMatches.forEach(idx => {
						if (this.board[idx] && this.board[idx].color === this.targetColor) {
							this.eliminatedCount++
						}
					})
				}

				// 处理相邻冰块消除
				const iceMatches = this.eliminateAdjacentIce(comboMatches)
				const allMatches = [...new Set([...comboMatches, ...iceMatches])]

				await this.delay(300)
				this.removeAndDrop(allMatches)
				await this.delay(300)

				// 处理后续连锁匹配
				await this.processMatches()
			}

			await this.finishWin()
		},

		// 完成通关，计算星星并弹出胜利窗口
		async finishWin() {
			this.stars = this.calculateStars()
			const updated = await this.updateProgress()

			if (updated) {
				uni.$emit('levelCompleted', { level: this.levelIndex, stars: this.stars })
			}

			this.isEndgameProcessing = false
			this.showWinModal = true
		},

		// 更新进度到服务器
		async updateProgress() {
			try {
				const currentUser = db.getCurrentUser()
				let updated = false
				
				if (currentUser && currentUser.id) {
					// 将关卡索引转换为关卡数（索引 0 = 第 1 关）
					const levelNumber = this.levelIndex + 1
					
					const result = await db.submitLevelComplete(
							currentUser.id,
							levelNumber,  // 传递关卡数而不是索引
							this.score,
							this.stars
						)
					
					if (result.success) {
						updated = true
						
						// 更新本地存储的用户信息（服务器返回的是关卡数，需要减 1 转为索引）
						const serverMaxLevel = result.data?.level || levelNumber
						const updatedUser = { 
							...currentUser, 
							maxLevel: Math.max(currentUser.maxLevel || 0, serverMaxLevel)
						}
						uni.setStorageSync('current_user', JSON.stringify(updatedUser))
						
						// 保存解锁的下一关到本地（关卡数）
						const nextLevelNumber = levelNumber + 1
						uni.setStorageSync('match3_max_unlocked', nextLevelNumber)
						
						uni.showToast({ title: '通关记录已保存', icon: 'success' })
					} else {
						console.error('同步到服务器失败:', result.message)
						uni.showToast({ title: '保存失败: ' + result.message, icon: 'none' })
					}
				} else {
					console.error('未找到当前用户信息')
				}
				
				// 保存到本地（作为备份，使用索引）
					const localMaxLevel = uni.getStorageSync('match3_max_level') || -1
					if (this.levelIndex > localMaxLevel) {
						uni.setStorageSync('match3_max_level', this.levelIndex)
						updated = true
					}

					// 保存本关星星数（取最高）
					const starsKey = `match3_level_stars_${this.levelIndex}`
					const savedStars = uni.getStorageSync(starsKey) || 0
					if (this.stars > savedStars) {
						uni.setStorageSync(starsKey, this.stars)
					}

					return updated
			} catch (e) {
				console.error('保存进度失败:', e)
				uni.showToast({ title: '保存异常', icon: 'none' })
				return false
			}
		},

		// 显示提示
		showHint() {
			const { rows, cols } = this.boardSize
			for (let i = 0; i < this.board.length; i++) {
				const neighbors = this.getNeighbors(i)
				for (let neighbor of neighbors) {
					// 模拟交换检查
					const temp = this.board[i].color
					this.board[i].color = this.board[neighbor].color
					this.board[neighbor].color = temp
					
					const matches = this.findMatches()
					
					// 恢复
					this.board[neighbor].color = this.board[i].color
					this.board[i].color = temp
					
					if (matches.length > 0) {
						this.hintIndices = [i, neighbor]
						setTimeout(() => {
							this.hintIndices = []
						}, 2000)
						return
					}
				}
			}
			uni.showToast({ title: '暂无可行移动', icon: 'none' })
		},

		// 获取相邻格子
		getNeighbors(index) {
			const { rows, cols } = this.boardSize
			const row = Math.floor(index / cols)
			const col = index % cols
			const neighbors = []
			
			if (row > 0) neighbors.push(index - cols)
			if (row < rows - 1) neighbors.push(index + cols)
			if (col > 0) neighbors.push(index - 1)
			if (col < cols - 1) neighbors.push(index + 1)
			
			return neighbors
		},

		// 返回主页面
		goBack() {
			this.stopBgm()
			const pages = getCurrentPages()
				if (pages.length > 1) {
					uni.navigateBack()
				} else {
					uni.reLaunch({
						url: '/pages/game/game'
					})
				}
			},

		// 停止关卡背景音乐
		stopBgm() {
			if (this.bgm) {
				this.bgm.stop()
				this.bgm.destroy()
				this.bgm = null
			}
			if (this.moneySound) {
				this.moneySound.stop()
				this.moneySound.destroy()
				this.moneySound = null
			}
		},

		// 播放消除音效
		playMoneySound() {
			if (this.moneySound) {
				this.moneySound.stop()
				this.moneySound.seek(0)
				this.moneySound.play()
			}
		},

		// 鼠标进入
		handleMouseEnter(index) {
			this.hoverIndex = index
		},

		// 鼠标离开
		handleMouseLeave() {
			this.hoverIndex = -1
		},

		// 重新开始
			restartLevel() {
				this.currentSteps = 0
				this.eliminatedCount = 0
				this.stars = 0
				this.initBoard()
			},

			// 打开暂停弹窗
			openPause() {
				if (this.showWinModal || this.showLoseModal || this.showEndlessModal) return
				this.showPauseModal = true
				this.stopTimer()
				if (this.bgm) {
					this.bgm.pause()
				}
			},

			// 继续游戏
			resumeGame() {
				this.showPauseModal = false
				if (this.gameMode === 'endless') {
					this.startTimer()
				}
				if (this.bgm) {
					this.bgm.play()
				}
			},

			// 暂停中重开
			pauseRestart() {
				this.showPauseModal = false
				if (this.gameMode === 'endless') {
					this.restartEndless()
				} else {
					this.restartLevel()
				}
				if (this.bgm) {
					this.bgm.play()
				}
			},

			// 暂停中返回主页
			pauseGoHome() {
				this.showPauseModal = false
				this.stopTimer()
				this.goBack()
			},

		// 显示无尽模式结果
		showEndlessResult() {
			this.saveEndlessScore()
			this.showEndlessModal = true
		},

		// 保存无尽模式分数
		async saveEndlessScore() {
			try {
				const currentUser = db.getCurrentUser()
				if (currentUser && currentUser.id) {
					const result = await db.submitEndlessScore(
						currentUser.id,
						this.score
					)
					
					if (result.success) {
						console.log('无尽模式分数已保存')
					} else {
						console.error('保存无尽模式分数失败:', result.message)
					}
				}
			} catch (e) {
				console.error('保存无尽模式分数异常:', e)
			}
		},

		// 重新开始无尽模式
		restartEndless() {
			this.score = 0
			this.currentSteps = 0
			this.timeLeft = 60
			this.showEndlessModal = false
			this.initBoard()
			this.startTimer()
		},

		// 下一关
			nextLevel() {
				if (this.levelIndex < this.levels.length - 1) {
					this.levelIndex++
					const level = this.levels[this.levelIndex]
					this.targetColor = level.targetColor
					this.targetCount = level.targetCount
					this.availableColors = level.colors
					this.maxSteps = level.maxSteps
					this.currentSteps = 0
					this.initBoard()
				}
			},

		// 延迟函数
		delay(ms) {
			return new Promise(resolve => setTimeout(resolve, ms))
		}
	}
}
</script>

<style scoped>
.level-container {
	min-height: 100vh;
	position: relative;
	overflow: hidden;
	background:
		radial-gradient(circle at 85% 8%, rgba(244, 147, 251, 0.18) 0%, transparent 45%),
		radial-gradient(circle at 10% 72%, rgba(76, 194, 196, 0.14) 0%, transparent 45%),
		linear-gradient(160deg, #1a1a2e 0%, #16213e 48%, #0f3460 100%);
}

/* 居中限宽内容列：宽屏下保持手机比例，避免拉伸变形 */
.page-inner {
	width: 100%;
	max-width: 860rpx;
	margin: 0 auto;
	padding: 20rpx 24rpx calc(40rpx + env(safe-area-inset-bottom));
	box-sizing: border-box;
}

/* 玻璃质感卡片统一样式 */
.box-card {
	background: rgba(255, 255, 255, 0.08);
	backdrop-filter: blur(20rpx);
	-webkit-backdrop-filter: blur(20rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.12);
	border-radius: 28rpx;
	box-shadow: 0 16rpx 50rpx rgba(0, 0, 0, 0.25);
}

.header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 22rpx 24rpx;
	background: rgba(255, 255, 255, 0.08);
	backdrop-filter: blur(20rpx);
	-webkit-backdrop-filter: blur(20rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.12);
	border-radius: 28rpx;
	margin-bottom: 20rpx;
	box-shadow: 0 16rpx 50rpx rgba(0, 0, 0, 0.25);
}

.pause-btn {
	width: 72rpx;
	height: 72rpx;
	line-height: 68rpx;
	text-align: center;
	font-size: 34rpx;
	color: #fff;
	background: rgba(255, 255, 255, 0.12);
	border: 1rpx solid rgba(255, 255, 255, 0.2);
	border-radius: 50%;
	transition: all 0.2s;
}

.pause-btn:active {
	transform: scale(0.9);
	background: rgba(255, 255, 255, 0.22);
}

.level-title {
	font-size: 36rpx;
	font-weight: bold;
	background: linear-gradient(135deg, #f093fb 0%, #a66bff 100%);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.target {
	font-size: 26rpx;
	color: #ffd166;
	font-weight: bold;
}

.score-board {
	text-align: center;
	padding: 30rpx;
	background: rgba(255, 255, 255, 0.08);
	backdrop-filter: blur(20rpx);
	-webkit-backdrop-filter: blur(20rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.12);
	border-radius: 28rpx;
	margin-bottom: 20rpx;
	box-shadow: 0 16rpx 50rpx rgba(0, 0, 0, 0.25);
}

.target-progress {
	background: rgba(255, 255, 255, 0.08);
	backdrop-filter: blur(20rpx);
	-webkit-backdrop-filter: blur(20rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.12);
	border-radius: 28rpx;
	padding: 34rpx 24rpx 24rpx;
	margin-bottom: 20rpx;
	box-shadow: 0 16rpx 50rpx rgba(0, 0, 0, 0.25);
}

.target-cards {
	display: flex;
	justify-content: center;
	align-items: flex-start;
	gap: 28rpx;
}

.target-card {
	position: relative;
	width: 132rpx;
	height: 132rpx;
	background: linear-gradient(160deg, #f7d9a8 0%, #edb876 100%);
	border: 6rpx solid #b97a3c;
	border-radius: 26rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	box-shadow: 0 10rpx 24rpx rgba(0, 0, 0, 0.35), inset 0 4rpx 10rpx rgba(255, 255, 255, 0.45);
}

/* 步数木牌：紫色系区分 */
.steps-card {
	background: linear-gradient(160deg, #cdd3ff 0%, #a3aef5 100%);
	border-color: #5a63b8;
}

.card-num {
	font-size: 52rpx;
	font-weight: bold;
	color: #3a3f7a;
	line-height: 1.1;
	text-shadow: 0 2rpx 0 rgba(255, 255, 255, 0.5);
}

.card-label {
	font-size: 20rpx;
	color: rgba(58, 63, 122, 0.85);
	margin-top: 2rpx;
}

.card-icon {
	width: 88rpx;
	height: 88rpx;
	border-radius: 14rpx;
	filter: drop-shadow(0 4rpx 8rpx rgba(0, 0, 0, 0.25));
}

.card-count {
	position: absolute;
	right: -10rpx;
	bottom: -12rpx;
	min-width: 52rpx;
	padding: 0 10rpx;
	height: 44rpx;
	line-height: 44rpx;
	text-align: center;
	font-size: 28rpx;
	font-weight: bold;
	color: #fff;
	background: linear-gradient(135deg, #2f9e44, #1f7a33);
	border: 3rpx solid rgba(255, 255, 255, 0.85);
	border-radius: 22rpx;
	box-shadow: 0 6rpx 14rpx rgba(0, 0, 0, 0.35);
}

.card-check {
	position: absolute;
	top: 50%;
	left: 50%;
	transform: translate(-50%, -50%);
	width: 76rpx;
	height: 76rpx;
	line-height: 76rpx;
	text-align: center;
	font-size: 56rpx;
	font-weight: bold;
	color: #fff;
	background: linear-gradient(135deg, #51cf66, #2f9e44);
	border-radius: 50%;
	border: 4rpx solid rgba(255, 255, 255, 0.9);
	box-shadow: 0 8rpx 20rpx rgba(47, 158, 68, 0.5);
}

.target-card.is-done .card-icon {
	opacity: 0.35;
}

.target-card.is-done .card-count {
	background: linear-gradient(135deg, #51cf66, #2f9e44);
}

.stars-progress {
	background: rgba(255, 255, 255, 0.08);
	backdrop-filter: blur(20rpx);
	-webkit-backdrop-filter: blur(20rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.12);
	border-radius: 28rpx;
	padding: 24rpx;
	margin-bottom: 20rpx;
	box-shadow: 0 16rpx 50rpx rgba(0, 0, 0, 0.25);
	display: flex;
	align-items: center;
	gap: 24rpx;
}

.score-side {
	flex-shrink: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-width: 140rpx;
	padding-right: 24rpx;
	border-right: 1rpx solid rgba(255, 255, 255, 0.12);
}

.side-score {
	font-size: 52rpx;
	font-weight: bold;
	line-height: 1.1;
	background: linear-gradient(135deg, #f093fb 0%, #a66bff 60%, #667eea 100%);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.side-label {
	font-size: 22rpx;
	color: rgba(255, 255, 255, 0.6);
	margin-top: 4rpx;
}

.stars-main {
	flex: 1;
	min-width: 0;
}

.stars-row {
	display: flex;
	justify-content: space-around;
	margin-bottom: 16rpx;
}

.star-item {
	display: flex;
	flex-direction: column;
	align-items: center;
	opacity: 0.4;
	transition: opacity 0.3s ease;
}

.star-item.star-active {
	opacity: 1;
}

.star-icon {
	font-size: 48rpx;
	color: #ffd166;
	text-shadow: 0 0 14rpx rgba(255, 209, 102, 0.6);
}

.star-require {
	font-size: 22rpx;
	color: rgba(255, 255, 255, 0.7);
	margin-top: 4rpx;
}

.score-progress-bg {
	width: 100%;
	height: 16rpx;
	background: rgba(255, 255, 255, 0.12);
	border-radius: 8rpx;
	overflow: hidden;
}

.score-progress-fill {
	height: 100%;
	background: linear-gradient(90deg, #ffd166, #ffa000);
	border-radius: 8rpx;
	transition: width 0.5s ease;
}

.current-score {
	font-size: 76rpx;
	font-weight: bold;
	background: linear-gradient(135deg, #f093fb 0%, #a66bff 60%, #667eea 100%);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.score-label {
	font-size: 28rpx;
	color: rgba(255, 255, 255, 0.75);
}

.steps-info {
	font-size: 32rpx;
	color: #4ecdc4;
	font-weight: bold;
	margin-top: 10rpx;
}

.steps-info.time-warning {
	color: #ff6b6b;
	animation: pulse 0.5s ease-in-out infinite;
}

.win-stars {
	display: flex;
	justify-content: center;
	gap: 24rpx;
	margin-bottom: 30rpx;
}

.result-star {
	font-size: 88rpx;
	color: #444;
	transition: all 0.3s ease;
	-webkit-text-stroke: 1rpx #8d6e63;
}

.result-star-active {
	color: #ffd166;
	text-shadow: 0 0 24rpx rgba(255, 209, 102, 0.8);
}

.game-board {
	position: relative;
	background: rgba(15, 34, 54, 0.5);
	backdrop-filter: blur(14rpx);
	-webkit-backdrop-filter: blur(14rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.14);
	border-radius: 30rpx;
	padding: 18rpx;
	width: 100%;
	aspect-ratio: 1;
	margin: 0 auto 20rpx;
	box-sizing: border-box;
	gap: 12rpx;
	box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.4);
}

.cell {
	aspect-ratio: 1;
	border-radius: 16rpx;
	transition: all 0.25s ease;
	box-shadow: inset 0 2rpx 6rpx rgba(255, 255, 255, 0.4), 0 4rpx 10rpx rgba(0, 0, 0, 0.2);
	background: linear-gradient(145deg, #8976b4, #e9edf574);
	padding: 8rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	overflow: hidden;
}

.cell-icon {
	width: 100%;
	height: 100%;
	border-radius: 10rpx;
	object-fit: cover;
}

.cell.selected {
	transform: scale(1.12);
	box-shadow: 0 0 24rpx rgba(255, 209, 102, 0.95);
	border: 3rpx solid #ffd166;
	padding: 4rpx;
	z-index: 20;
}

.cell.matched {
	animation: explodeAnimation 0.4s ease forwards;
	position: relative;
}

.cell.matched::before {
	content: '';
	position: absolute;
	top: 50%;
	left: 50%;
	width: 100%;
	height: 100%;
	background: radial-gradient(circle, rgba(255, 209, 102, 0.9) 0%, rgba(255, 160, 0, 0.55) 50%, transparent 70%);
	transform: translate(-50%, -50%) scale(0);
	animation: rippleAnimation 0.3s ease-out forwards;
	border-radius: 50%;
	z-index: 10;
}

.cell.hint {
	animation: hintAnimation 1s ease infinite;
}

.cell.special-horizontal {
	animation: horizontalRotate 1s ease-in-out infinite;
	box-shadow: 0 0 24rpx rgba(66, 165, 245, 0.95);
	border: 3rpx solid #42a5f5;
}

.cell.special-vertical {
	animation: verticalRotate 1s ease-in-out infinite;
	box-shadow: 0 0 24rpx rgba(240, 98, 146, 0.95);
	border: 3rpx solid #f06292;
}

.cell.special-color {
	animation: colorPulse 1s ease-in-out infinite;
	box-shadow: 0 0 24rpx rgba(255, 209, 102, 0.95);
	border: 3rpx solid #ffd166;
}

.special-indicator {
	position: absolute;
	top: 50%;
	left: 50%;
	transform: translate(-50%, -50%);
	z-index: 5;
}

.special-icon {
	font-size: 36rpx;
	color: #fff;
	font-weight: bold;
	text-shadow: 0 0 10rpx rgba(0, 0, 0, 0.6);
}

/* 冰块障碍 */
.cell.ice {
	background: linear-gradient(135deg, #a4e1f7, #79c7ee);
	border: 4rpx solid #4ecdc4;
	box-shadow: 0 0 18rpx rgba(78, 205, 196, 0.6);
	cursor: not-allowed;
}

.cell.ice .cell-icon {
	border-radius: 8rpx;
	opacity: 0.9;
}

@keyframes horizontalRotate {
	0%, 100% { transform: rotateY(0deg); }
	50% { transform: rotateY(180deg); }
}

@keyframes verticalRotate {
	0%, 100% { transform: rotateX(0deg); }
	50% { transform: rotateX(180deg); }
}

@keyframes colorPulse {
	0%, 100% {
		transform: scale(1);
		box-shadow: 0 0 24rpx rgba(255, 209, 102, 0.9);
	}
	50% {
		transform: scale(1.05);
		box-shadow: 0 0 34rpx rgba(255, 209, 102, 1);
	}
}

.cell.hover {
	transform: scale(1.1);
	box-shadow: 0 0 18rpx rgba(166, 107, 255, 0.85);
	border: 3rpx solid #a66bff;
	padding: 4rpx;
	cursor: pointer;
}

@keyframes explodeAnimation {
	0% {
		transform: scale(1) rotate(0deg);
		opacity: 1;
		box-shadow: 0 0 0 0 rgba(255, 209, 102, 0);
	}
	30% {
		transform: scale(1.3) rotate(15deg);
		opacity: 1;
		box-shadow: 0 0 22rpx 12rpx rgba(255, 209, 102, 0.9);
	}
	100% {
		transform: scale(0) rotate(30deg);
		opacity: 0;
		box-shadow: 0 0 44rpx 24rpx rgba(255, 209, 102, 0);
	}
}

@keyframes rippleAnimation {
	0% {
		transform: translate(-50%, -50%) scale(0);
		opacity: 1;
	}
	100% {
		transform: translate(-50%, -50%) scale(2.5);
		opacity: 0;
	}
}

@keyframes hintAnimation {
	0%, 100% { box-shadow: 0 0 12rpx rgba(255, 209, 102, 0.6); }
	50% { box-shadow: 0 0 32rpx rgba(255, 209, 102, 1); }
}

.controls {
	display: flex;
	gap: 20rpx;
	justify-content: center;
	padding: 0 30rpx;
}

.btn-hint {
	flex: 1;
	height: 92rpx;
	line-height: 92rpx;
	border-radius: 46rpx;
	font-size: 32rpx;
	font-weight: bold;
	box-shadow: 0 10rpx 30rpx rgba(0, 0, 0, 0.3);
	background: linear-gradient(135deg, #ffd166, #ffa000);
	color: #333;
}

.btn-hint:active {
	transform: scale(0.96);
}

.btn-hint::after {
	border: none;
}

/* ===== 弹窗样式 ===== */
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
	position: relative;
	background:
		radial-gradient(circle at 90% 0%, rgba(244, 147, 251, 0.14) 0%, transparent 45%),
		rgba(26, 30, 52, 0.96);
	backdrop-filter: blur(24rpx);
	-webkit-backdrop-filter: blur(24rpx);
	border: 1rpx solid rgba(255, 255, 255, 0.16);
	border-radius: 34rpx;
	padding: 60rpx 50rpx 50rpx;
	text-align: center;
	width: 100%;
	max-width: 620rpx;
	box-sizing: border-box;
	box-shadow: 0 30rpx 80rpx rgba(0, 0, 0, 0.55);
	animation: modalShow 0.3s ease;
	overflow: hidden;
}

.modal-content::before {
	content: '';
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	height: 10rpx;
	background: linear-gradient(90deg, #667eea, #a66bff, #f093fb);
}

@keyframes modalShow {
	from { transform: scale(0.85) translateY(20rpx); opacity: 0; }
	to { transform: scale(1) translateY(0); opacity: 1; }
}

.win-icon, .lose-icon, .endless-icon {
	font-size: 110rpx;
	margin-bottom: 20rpx;
	display: inline-block;
	animation: float 3s ease-in-out infinite;
}

.win-title, .lose-title, .endless-title {
	font-size: 50rpx;
	font-weight: bold;
	margin-bottom: 30rpx;
}

.win-title {
	background: linear-gradient(135deg, #ffd166, #f093fb);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.lose-title {
	background: linear-gradient(135deg, #ff8a8a, #ff5e62);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.endless-title {
	background: linear-gradient(135deg, #c084fc, #7e57c2);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
}

.endless-info, .win-info, .lose-info {
	margin-bottom: 40rpx;
	background: rgba(255, 255, 255, 0.07);
	border: 1rpx solid rgba(255, 255, 255, 0.12);
	border-radius: 20rpx;
	padding: 10rpx 30rpx;
}

.info-item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 20rpx 0;
	border-bottom: 1rpx solid rgba(255, 255, 255, 0.1);
}

.info-item:last-child {
	border-bottom: none;
}

.label {
	color: rgba(255, 255, 255, 0.6);
	font-size: 28rpx;
}

.value {
	color: #ffd166;
	font-size: 32rpx;
	font-weight: bold;
}

.modal-buttons {
	display: flex;
	flex-direction: column;
	gap: 20rpx;
}

.btn-next, .btn-back, .btn-retry {
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 44rpx;
	font-size: 32rpx;
	font-weight: bold;
}

.btn-next {
	background: linear-gradient(135deg, #667eea, #a66bff);
	color: #fff;
	box-shadow: 0 10rpx 28rpx rgba(102, 126, 234, 0.4);
}

.btn-retry {
	background: linear-gradient(135deg, #ff7a7a, #ef5350);
	color: #fff;
	box-shadow: 0 10rpx 28rpx rgba(239, 83, 80, 0.35);
}

.btn-back {
	background: rgba(255, 255, 255, 0.1);
	border: 1rpx solid rgba(255, 255, 255, 0.2);
	color: rgba(255, 255, 255, 0.85);
}

.btn-next:active, .btn-back:active, .btn-retry:active {
	transform: scale(0.96);
}

.btn-next::after, .btn-back::after, .btn-retry::after {
	border: none;
}

/* 暂停弹窗 */
.pause-icon {
	font-size: 96rpx;
	margin-bottom: 10rpx;
	display: inline-block;
	color: #fff;
}

.pause-title {
	font-size: 46rpx;
	font-weight: bold;
	background: linear-gradient(135deg, #a8b4ff, #f093fb);
	-webkit-background-clip: text;
	background-clip: text;
	-webkit-text-fill-color: transparent;
	margin-bottom: 36rpx;
}

.pause-buttons {
	flex-direction: row;
}

.btn-pause {
	flex: 1;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 44rpx;
	font-size: 30rpx;
	font-weight: bold;
	padding: 0;
}

.btn-pause::after {
	border: none;
}

.btn-pause:active {
	transform: scale(0.96);
}

.btn-home {
	background: rgba(255, 255, 255, 0.1);
	border: 1rpx solid rgba(255, 255, 255, 0.2);
	color: rgba(255, 255, 255, 0.85);
}

.btn-pause.btn-restart {
	background: linear-gradient(135deg, #ff7a7a, #ef5350);
	color: #fff;
	box-shadow: 0 10rpx 28rpx rgba(239, 83, 80, 0.35);
}

.btn-continue {
	background: linear-gradient(135deg, #667eea, #a66bff);
	color: #fff;
	box-shadow: 0 10rpx 28rpx rgba(102, 126, 234, 0.4);
}

/* 宽屏（PC浏览器）：内容锁定为手机宽度居中 */
@media screen and (min-width: 520px) {
	.page-inner {
		max-width: 480px;
	}
	.modal-content {
		max-width: 400px;
	}
}

/* 窄屏适配：压缩棋盘内边距与间距，避免图标挤在一起 */
@media (max-width: 360px) {
	.page-inner {
		padding-left: 16rpx;
		padding-right: 16rpx;
	}
	.game-board {
		padding: 10rpx;
		gap: 8rpx;
		border-radius: 22rpx;
	}
	.cell {
		border-radius: 12rpx;
		padding: 5rpx;
	}
}
</style>

<template>
  <view class="game-container" :class="{ 'ikun-mode': gameMode === 'ikun' }">
    <view class="header">
      <view class="game-info">
        <button class="back-btn" @tap="goBack">←</button>
        <text class="game-title">消消乐</text>
      </view>
      <view class="score-board">
        <view class="score-item">
          <text class="score-label">分数</text>
          <text class="score-value">{{ score }}</text>
        </view>
        <view class="score-item" v-if="showTimer">
          <text class="score-label">时间</text>
          <text class="score-value" :class="{ warning: timeLeft <= 10 }">{{ timeLeft }}</text>
        </view>
        <view class="score-item" v-if="showMoves">
          <text class="score-label">步数</text>
          <text class="score-value" :class="{ warning: movesLeft <= 5 }">{{ movesLeft }}</text>
        </view>
        <view class="score-item">
          <text class="score-label">最高分</text>
          <text class="score-value">{{ highScore }}</text>
        </view>
      </view>
      <view class="target-score" v-if="showTarget">
        目标分数: <text class="target-value">{{ targetScore }}</text>
      </view>
    </view>
    
    <view class="game-board" :style="boardStyle">
      <view
        v-for="(row, rowIndex) in board"
        :key="rowIndex"
        class="board-row"
      >
        <view
          v-for="(cell, colIndex) in row"
          :key="colIndex"
          class="board-cell"
          :class="getCellClass(rowIndex, colIndex)"
          @tap="handleCellClick(rowIndex, colIndex)"
        >
          <text class="cell-symbol">{{ getSymbol(cell) }}</text>
        </view>
      </view>
    </view>
    
    <view class="controls">
      <button class="control-btn" @tap="newGame">新游戏</button>
      <button class="control-btn" @tap="showHint">提示</button>
      <button class="control-btn" :class="{ disabled: changeColorsLeft <= 0 }" @tap="changeColors">变色 ({{ changeColorsLeft }})</button>
      <button class="control-btn" :class="{ active: autoHintEnabled }" @tap="toggleAutoHint">自动提醒</button>
      <button class="control-btn end-btn" @tap="endGame('游戏结束')" v-if="gameMode === 'classic' && gameStarted">结束游戏</button>
    </view>
    
    <view class="message" v-if="message">{{ message }}</view>
    
    <view class="particles-container">
      <view 
        v-for="particle in particles" 
        :key="particle.id"
        class="particle"
        :class="particle.color"
        :style="getParticleStyle(particle)"
      ></view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { 
  GAME_MODES, 
  SYMBOLS, 
  IKUN_SYMBOLS, 
  COLORS, 
  getHighScore, 
  saveScore
} from '@/utils/game'
import { audioManager } from '@/utils/audio'

const gameMode = ref('classic')
const board = ref<number[][]>([])
const score = ref(0)
const highScore = ref(0)
const timeLeft = ref(60)
const movesLeft = ref(30)
const targetScore = ref(1000)
const selectedCell = ref<{ row: number; col: number } | null>(null)
const isAnimating = ref(false)
const autoHintEnabled = ref(false)
const autoHintInterval = ref<number | null>(null)
const timerInterval = ref<number | null>(null)
const gameStarted = ref(false)
const message = ref('')
const hintCells = ref<{ row: number; col: number }[]>([])
const matchedCells = ref<{ row: number; col: number }[]>([])
const particles = ref<{ id: number; x: number; y: number; color: string }[]>([])
const changeColorsLeft = ref(0)

let rows = 8
let cols = 8
let totalColors = 6
let ikunBgm: UniApp.InnerAudioContext | null = null

const showTimer = computed(() => gameMode.value === 'timed')
const showMoves = computed(() => gameMode.value === 'moves')
const showTarget = computed(() => gameMode.value === 'challenge' || gameMode.value === 'ikun')

const boardStyle = computed(() => ({
  gridTemplateColumns: `repeat(${cols}, 1fr)`
}))

onLoad((options) => {
  gameMode.value = options?.mode || 'classic'

  // ikun 模式单独播放背景音乐
  if (gameMode.value === 'ikun') {
    if (uni.$bgm) {
      uni.$bgm.pause()
    }
    ikunBgm = uni.createInnerAudioContext()
    ikunBgm.src = '/static/bgm/ikun.m4a'
    ikunBgm.loop = true
    ikunBgm.volume = 0.5
    ikunBgm.play()
  }

  initGame()
})

onUnmounted(() => {
  clearIntervals()

  // 清理 ikun 背景音乐
  if (ikunBgm) {
    ikunBgm.stop()
    ikunBgm.destroy()
    ikunBgm = null
  }
})

function initGame() {
  clearIntervals()
  
  score.value = 0
  selectedCell.value = null
  isAnimating.value = false
  autoHintEnabled.value = false
  gameStarted.value = false
  message.value = ''
  hintCells.value = []
  matchedCells.value = []
  particles.value = []
  changeColorsLeft.value = ['moves', 'timed', 'challenge'].includes(gameMode.value) ? 3 : 999
  
  rows = 8
  cols = 8
  totalColors = 6
  timeLeft.value = 60
  movesLeft.value = 30
  targetScore.value = gameMode.value === 'ikun' ? 2000 : 1000
  
  highScore.value = getHighScore(gameMode.value)
  createBoard()
  
  if (gameMode.value === 'timed') {
    startTimer()
  }
  
  gameStarted.value = true
}

function clearIntervals() {
  if (timerInterval.value) {
    clearInterval(timerInterval.value)
    timerInterval.value = null
  }
  if (autoHintInterval.value) {
    clearInterval(autoHintInterval.value)
    autoHintInterval.value = null
  }
}

function createBoard() {
  const newBoard: number[][] = []
  for (let i = 0; i < rows; i++) {
    newBoard[i] = []
    for (let j = 0; j < cols; j++) {
      let color
      do {
        color = Math.floor(Math.random() * totalColors)
      } while (wouldMatch(newBoard, i, j, color))
      newBoard[i][j] = color
    }
  }
  board.value = newBoard
}

function wouldMatch(board: number[][], row: number, col: number, color: number): boolean {
  if (row >= 2) {
    if (board[row - 1][col] === color && board[row - 2][col] === color) {
      return true
    }
  }
  if (col >= 2) {
    if (board[row][col - 1] === color && board[row][col - 2] === color) {
      return true
    }
  }
  return false
}

function getSymbol(color: number): string {
  return gameMode.value === 'ikun' ? IKUN_SYMBOLS[color] : SYMBOLS[color]
}

function getCellClass(row: number, col: number): string {
  const classes: string[] = []
  
  if (gameMode.value !== 'ikun') {
    classes.push(COLORS[board.value[row][col]])
  }
  
  if (selectedCell.value?.row === row && selectedCell.value?.col === col) {
    classes.push('selected')
  }
  
  const isHint = hintCells.value.some(c => c.row === row && c.col === col)
  if (isHint) {
    classes.push('hint')
  }
  
  const isMatched = matchedCells.value.some(c => c.row === row && c.col === col)
  if (isMatched) {
    classes.push('matched')
  }
  
  return classes.join(' ')
}

function handleCellClick(row: number, col: number) {
  if (isAnimating.value || !gameStarted.value) return
  
  if (!selectedCell.value) {
    selectedCell.value = { row, col }
    return
  }
  
  const { row: selectedRow, col: selectedCol } = selectedCell.value
  
  if (selectedRow === row && selectedCol === col) {
    selectedCell.value = null
    return
  }
  
  const isAdjacent = 
    (Math.abs(selectedRow - row) === 1 && selectedCol === col) ||
    (Math.abs(selectedCol - col) === 1 && selectedRow === row)
  
  if (!isAdjacent) {
    selectedCell.value = { row, col }
    return
  }
  
  swapAndCheck(selectedRow, selectedCol, row, col)
}

async function swapAndCheck(row1: number, col1: number, row2: number, col2: number) {
  isAnimating.value = true
  selectedCell.value = null
  hintCells.value = []
  
  swap(row1, col1, row2, col2)
  audioManager.playSwapSound()
  
  const matches = findMatches()
  
  if (matches.length === 0) {
    await sleep(300)
    swap(row1, col1, row2, col2)
    
    if (showMoves.value) {
      movesLeft.value--
      if (movesLeft.value <= 0) {
        endGame('步数用完！')
      }
    }
    
    isAnimating.value = false
    return
  }
  
  if (showMoves.value) {
    movesLeft.value--
  }
  
  await processMatches(matches)
  
  isAnimating.value = false
  
  if (gameMode.value === 'level') {
    if (score.value >= targetScore.value) {
      endGame('🎉 挑战成功！')
    } else if (movesLeft.value <= 0) {
      endGame('步数用完！')
    }
  } else if (gameMode.value === 'challenge' || gameMode.value === 'ikun') {
    if (score.value >= targetScore.value) {
      endGame('🎉 挑战成功！')
    }
  }
}

function swap(row1: number, col1: number, row2: number, col2: number) {
  const temp = board.value[row1][col1]
  board.value[row1][col1] = board.value[row2][col2]
  board.value[row2][col2] = temp
}

function findMatches(): { row: number; col: number }[] {
  const matches: { row: number; col: number }[] = []
  
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols - 2; col++) {
      const color = board.value[row][col]
      if (color === board.value[row][col + 1] && color === board.value[row][col + 2]) {
        matches.push({ row, col }, { row, col: col + 1 }, { row, col: col + 2 })
        let k = col + 3
        while (k < cols && board.value[row][k] === color) {
          matches.push({ row, col: k })
          k++
        }
      }
    }
  }
  
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows - 2; row++) {
      const color = board.value[row][col]
      if (color === board.value[row + 1][col] && color === board.value[row + 2][col]) {
        matches.push({ row, col }, { row: row + 1, col }, { row: row + 2, col })
        let k = row + 3
        while (k < rows && board.value[k][col] === color) {
          matches.push({ row: k, col })
          k++
        }
      }
    }
  }
  
  const uniqueMatches = matches.filter(
    (match, index, self) =>
      index === self.findIndex(m => m.row === match.row && m.col === match.col)
  )
  
  return uniqueMatches
}

async function processMatches(matches: { row: number; col: number }[]) {
  while (matches.length > 0) {
    matchedCells.value = matches
    
    const points = matches.length * 10 + (matches.length - 3) * 5
    score.value += points
    
    audioManager.playMatchSound(matches.length)
    
    if (matches.length >= 4) {
      createParticles(matches)
    }
    
    if (score.value > highScore.value) {
      highScore.value = score.value
    }
    
    await sleep(400)
    
    for (const match of matches) {
      board.value[match.row][match.col] = -1
    }
    
    matchedCells.value = []
    
    await dropBlocks()
    audioManager.playDropSound()
    
    await fillBoard()
    
    matches = findMatches()
  }
}

async function dropBlocks() {
  for (let col = 0; col < cols; col++) {
    let emptyRow = rows - 1
    for (let row = rows - 1; row >= 0; row--) {
      if (board.value[row][col] !== -1) {
        if (row !== emptyRow) {
          board.value[emptyRow][col] = board.value[row][col]
          board.value[row][col] = -1
        }
        emptyRow--
      }
    }
  }
  await sleep(200)
}

async function fillBoard() {
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      if (board.value[row][col] === -1) {
        board.value[row][col] = Math.floor(Math.random() * totalColors)
      }
    }
  }
  await sleep(300)
}

function startTimer() {
  timerInterval.value = setInterval(() => {
    timeLeft.value--
    if (timeLeft.value <= 0) {
      endGame('时间到！')
    }
  }, 1000) as unknown as number
}

function endGame(msg: string) {
  clearIntervals()
  gameStarted.value = false
  
  const playerName = '玩家'
  saveScore(gameMode.value, playerName, score.value)
  
  message.value = `${msg} 最终得分: ${score.value}`
  
  if (score.value >= targetScore.value && (gameMode.value === 'challenge' || gameMode.value === 'ikun')) {
    audioManager.playSuccessSound()
    setTimeout(() => {
      message.value = '🎉 挑战成功！🎉'
    }, 2000)
  }
}

function showHint() {
  if (isAnimating.value) return
  
  const hint = findHint()
  if (hint) {
    hintCells.value = [hint.cell1, hint.cell2]
    setTimeout(() => {
      hintCells.value = []
    }, 2000)
  }
}

function findHint(): { cell1: { row: number; col: number }; cell2: { row: number; col: number } } | null {
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (col < cols - 1) {
        swap(row, col, row, col + 1)
        if (findMatches().length > 0) {
          swap(row, col, row, col + 1)
          return {
            cell1: { row, col },
            cell2: { row, col: col + 1 }
          }
        }
        swap(row, col, row, col + 1)
      }
      
      if (row < rows - 1) {
        swap(row, col, row + 1, col)
        if (findMatches().length > 0) {
          swap(row, col, row + 1, col)
          return {
            cell1: { row, col },
            cell2: { row: row + 1, col }
          }
        }
        swap(row, col, row + 1, col)
      }
    }
  }
  return null
}

async function changeColors() {
  if (isAnimating.value) return
  if (changeColorsLeft.value <= 0) {
    message.value = '变色次数已用完！'
    setTimeout(() => { message.value = '' }, 2000)
    return
  }
  
  isAnimating.value = true
  changeColorsLeft.value--
  
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      board.value[row][col] = Math.floor(Math.random() * totalColors)
    }
  }
  
  await sleep(200)
  
  const matches = findMatches()
  if (matches.length > 0) {
    await processMatches(matches)
  }
  
  isAnimating.value = false
}

function toggleAutoHint() {
  autoHintEnabled.value = !autoHintEnabled.value
  
  if (autoHintEnabled.value) {
    autoHintInterval.value = setInterval(() => {
      if (!isAnimating.value && gameStarted.value) {
        showHint()
      }
    }, 5000) as unknown as number
  } else if (autoHintInterval.value) {
    clearInterval(autoHintInterval.value)
    autoHintInterval.value = null
  }
}

function newGame() {
  initGame()
}
// 返回主页面
function goBack() {
  // 清理 ikun 背景音乐
  if (ikunBgm) {
    ikunBgm.stop()
    ikunBgm.destroy()
    ikunBgm = null
  }

  uni.navigateBack({
    fail: () => {
      uni.switchTab({ url: '/pages/game/game' })
    }
  })
}

function createParticles(matches: { row: number; col: number }[]) {
  const newParticles: { id: number; x: number; y: number; color: string }[] = []
  
  matches.forEach((match, index) => {
    for (let i = 0; i < 5; i++) {
      newParticles.push({
        id: Date.now() + index * 5 + i,
        x: match.col,
        y: match.row,
        color: COLORS[board.value[match.row][match.col]]
      })
    }
  })
  
  particles.value = newParticles
  
  setTimeout(() => {
    particles.value = []
  }, 600)
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function getParticleStyle(particle: { x: number; y: number; color: string }) {
  const cellSize = 100 / cols
  const randomX = (Math.random() - 0.5) * 60
  const randomY = (Math.random() - 0.5) * 60
  return {
    left: `${particle.x * cellSize + cellSize / 2}%`,
    top: `${particle.y * cellSize + cellSize / 2}%`,
    transform: `translate(${randomX}px, ${randomY}px)`
  }
}
</script>

<style lang="scss" scoped>
.game-container {
  width: 100%;
  min-height: 100vh;
  padding: 15px;
  box-sizing: border-box;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
  display: flex;
  flex-direction: column;
}

.game-container.ikun-mode {
  background: linear-gradient(145deg, #1a1a2e 0%, #16213e 0%, #0f3460 100%);
}

.header {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 20px;
  padding: 20px;
  margin-bottom: 15px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.game-container.ikun-mode .header {
  background: rgba(26, 26, 46, 0.9);
  border: 2px solid #e94560;
}

.game-info {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.back-btn {
  background: transparent;
  border: none;
  font-size: 24px;
  color: #764ba2;
}

.game-container.ikun-mode .back-btn {
  color: #e94560;
}

.game-title {
  font-size: 20px;
  font-weight: bold;
  color: #764ba2;
}

.game-container.ikun-mode .game-title {
  color: #e94560;
}

.score-board {
  display: flex;
  justify-content: space-around;
  flex-wrap: wrap;
}

.score-item {
  text-align: center;
}

.score-label {
  font-size: 12px;
  color: #888;
  display: block;
}

.game-container.ikun-mode .score-label {
  color: rgba(255, 255, 255, 0.6);
}

.score-value {
  font-size: 18px;
  font-weight: bold;
  color: #764ba2;
}

.game-container.ikun-mode .score-value {
  color: #e94560;
}

.score-value.warning {
  color: #f00;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.target-score {
  text-align: center;
  margin-top: 10px;
  font-size: 14px;
  color: #764ba2;
}

.game-container.ikun-mode .target-score {
  color: #e94560;
}

.target-value {
  font-weight: bold;
}

.game-board {
  display: grid;
  gap: 5px;
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  padding: 12px;
  border-radius: 20px;
  margin-bottom: 15px;
  width: 100%;
  max-width: 420px;
  aspect-ratio: 1;
  margin-left: auto;
  margin-right: auto;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.3);
}

.game-container.ikun-mode .game-board {
  background: rgba(233, 69, 96, 0.1);
  border: 2px solid #e94560;
}

.board-row {
  display: contents;
}

.board-cell {
  aspect-ratio: 1;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 10px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 26px;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1), inset 0 2px 4px rgba(255, 255, 255, 0.8);
}

.game-container.ikun-mode .board-cell {
  background: linear-gradient(145deg, #2a2a4a, #1a1a3a);
  border: 2px solid #3a3a5a;
}

.board-cell.red { background: linear-gradient(145deg, #ff6b6b, #ee5a5a); }
.board-cell.blue { background: linear-gradient(145deg, #4ecdc4, #44b3ab); }
.board-cell.green { background: linear-gradient(145deg, #95e67a, #7ed56f); }
.board-cell.yellow { background: linear-gradient(145deg, #ffd93d, #f4c430); }
.board-cell.purple { background: linear-gradient(145deg, #c56cf0, #a55eea); }
.board-cell.orange { background: linear-gradient(145deg, #ff9f43, #ee8c2c); }

.board-cell.selected {
  transform: scale(1.1);
  box-shadow: 0 0 15px rgba(118, 75, 162, 0.5);
}

.game-container.ikun-mode .board-cell.selected {
  box-shadow: 0 0 15px rgba(233, 69, 96, 0.5);
}

.board-cell.hint {
  animation: hintAnim 0.8s infinite;
  box-shadow: 0 0 20px rgba(255, 215, 0, 0.8), 0 0 40px rgba(255, 215, 0, 0.6);
  border: 3px solid #ffd700;
  z-index: 10;
}

.game-container.ikun-mode .board-cell.hint {
  box-shadow: 0 0 20px rgba(233, 69, 96, 0.8), 0 0 40px rgba(233, 69, 96, 0.6);
  border: 3px solid #e94560;
}

@keyframes hintAnim {
  0%, 100% {
    transform: scale(1);
    filter: brightness(1);
  }
  50% {
    transform: scale(1.15);
    filter: brightness(1.3);
  }
}

.board-cell.matched {
  animation: disappear 0.4s forwards;
}

@keyframes disappear {
  0% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.2) rotate(180deg); }
  100% { transform: scale(0); opacity: 0; }
}

.cell-symbol {
  font-size: 24px;
}

.game-container.ikun-mode .cell-symbol {
  font-size: 28px;
}

.controls {
  display: flex;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: auto;
}

.control-btn {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  padding: 14px 24px;
  font-size: 14px;
  border-radius: 25px;
  font-weight: bold;
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
  transition: all 0.3s;
}

.control-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(102, 126, 234, 0.6);
}

.game-container.ikun-mode .control-btn {
  background: linear-gradient(135deg, #e94560, #c73e54);
}

.control-btn.active {
  background: linear-gradient(135deg, #f093fb, #f5576c);
}

.game-container.ikun-mode .control-btn.active {
  background: linear-gradient(135deg, #ff6b6b, #e94560);
}

.control-btn:active {
  transform: scale(0.95);
}

.message {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 20px 40px;
  border-radius: 15px;
  font-size: 20px;
  text-align: center;
  z-index: 100;
  animation: fadeIn 0.3s;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
</style>

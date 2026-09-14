<template>
	<view class="tab-bar">
		<view
			v-for="tab in tabs"
			:key="tab.path"
			class="tab-item"
			:class="{ active: isActive(tab.path) }"
			@tap="go(tab.path)"
		>
			<view class="tab-icon">
				<text>{{ tab.icon }}</text>
			</view>
			<text class="tab-text">{{ tab.text }}</text>
		</view>
	</view>
</template>

<script>
	import db from '@/utils/db.js'

	const TAB_DEFS = [
		{ path: '/pages/game/game', icon: '🎮', text: '游戏' },
		{ path: '/pages/rank/rank', icon: '🏆', text: '排行榜' },
		{ path: '/pages/profile/profile', icon: '👤', text: '我的' },
		{ path: '/pages/admin/admin', icon: '⚙️', text: '用户管理' }
	]

	export default {
		data() {
			return {
				role: 0
			}
		},
		computed: {
			// 根据角色决定可见的 tab
			tabs() {
				return TAB_DEFS.filter(t => {
					// 超级管理员(role=2)：无游戏 tab
					if (t.path === '/pages/game/game' && this.role === 2) return false
					// 用户管理 tab：仅管理员(role=1)和超级管理员(role=2)可见
					if (t.path === '/pages/admin/admin' && this.role !== 1 && this.role !== 2) return false
					return true
				})
			}
		},
		created() {
			const user = db.getCurrentUser()
			this.role = user ? user.role : 0
		},
		methods: {
			currentRoute() {
				const pages = getCurrentPages()
				const cur = pages[pages.length - 1]
				return cur ? '/' + cur.route : ''
			},
			isActive(path) {
				return this.currentRoute() === path
			},
			go(path) {
				if (this.isActive(path)) return
				uni.reLaunch({ url: path })
			}
		}
	}
</script>

<style scoped>
	.tab-bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 999;
		display: flex;
		background: rgba(20, 24, 46, 0.92);
		backdrop-filter: blur(20rpx);
		-webkit-backdrop-filter: blur(20rpx);
		border-top: 1rpx solid rgba(255, 255, 255, 0.12);
		padding-bottom: env(safe-area-inset-bottom);
		box-shadow: 0 -10rpx 30rpx rgba(0, 0, 0, 0.35);
	}

	.tab-item {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 14rpx 0 12rpx;
		color: rgba(255, 255, 255, 0.55);
		transition: all 0.25s ease;
	}

	.tab-icon {
		font-size: 44rpx;
		line-height: 1;
		opacity: 0.9;
		filter: grayscale(0.7);
		transition: all 0.25s ease;
	}

	.tab-text {
		font-size: 22rpx;
		margin-top: 6rpx;
		font-weight: 500;
	}

	.tab-item.active {
		color: #fff;
	}

	.tab-item.active .tab-icon {
		opacity: 1;
		filter: none;
		transform: translateY(-4rpx) scale(1.1);
	}

	.tab-item.active .tab-text {
		background: linear-gradient(135deg, #a8b4ff, #f093fb);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
		font-weight: bold;
	}

	@media screen and (min-width: 520px) {
		.tab-bar {
			left: 50%;
			right: auto;
			width: 480px;
			transform: translateX(-50%);
			border-radius: 24rpx 24rpx 0 0;
		}
	}
</style>
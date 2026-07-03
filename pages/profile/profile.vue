<template>
	<view class="container">
		<image class="bg-image" src="/static/background/3.jpg" mode="aspectFill" />
		<view class="content-wrapper">
			<view class="profile-card">
				<view class="avatar-wrapper" @click="chooseAvatar">
					<image v-if="userInfo.avatar" class="avatar" :src="userInfo.avatar" mode="aspectFill" />
					<view v-else class="avatar-default">{{ nicknameFirstChar }}</view>
					<view class="avatar-tip">点击更换头像</view>
				</view>
				<view class="nickname" @click="editNickname">{{ userInfo.nickname || userInfo.username }}</view>
				<view class="username">@{{ userInfo.username }}</view>
			</view>

			<view class="info-list">
				<view class="info-item">
					<text class="info-label">最高通关记录</text>
					<text class="info-value">{{ userInfo.maxLevel > 0 ? userInfo.maxLevel : 0 }} 关</text>
				</view>
			</view>

			<view v-if="isAdmin" class="info-list admin-section">
				<view class="info-item admin-entry" @click="goAdmin">
					<text class="info-label">用户管理</text>
					<text class="info-value admin-arrow">→</text>
				</view>
			</view>

			<view class="logout-section">
				<button class="btn-logout" @click="logout">退出登录</button>
			</view>
		</view>
	</view>
</template>

<script>
	import db from '@/utils/db.js'

	export default {
		data() {
			return {
				userInfo: {}
			}
		},
		computed: {
			nicknameFirstChar() {
				const name = this.userInfo.nickname || this.userInfo.username || '用'
				return name.charAt(0).toUpperCase()
			},
			isAdmin() {
				return this.userInfo && this.userInfo.role === 2
			}
		},
		onShow() {
			this.loadUserInfo()
			// 进入我的页面时播放背景音乐
			if (uni.$bgm) {
				uni.$bgm.play()
			}
		},
		onLoad() {
			// 监听通关事件，刷新数据
			uni.$on('levelCompleted', () => {
				this.loadUserInfo()
			})
		},
		onHide() {
			// 离开我的页面时暂停背景音乐
			if (uni.$bgm) {
				uni.$bgm.pause()
			}
		},
		onUnload() {
			uni.$off('levelCompleted')
			// 离开我的页面时暂停背景音乐
			if (uni.$bgm) {
				uni.$bgm.pause()
			}
		},
		methods: {
			goAdmin() {
				uni.navigateTo({
					url: '/pages/admin/admin'
				})
			},
			async loadUserInfo() {
				const user = db.getCurrentUser()
				if (user && user.id) {
					// 优先使用新的进度API获取详细进度
					const progressResult = await db.getUserProgress(user.id)
					if (progressResult.success && progressResult.progress) {
						// 获取用户基本信息
						const userResult = await db.getUserById(user.id)
						if (userResult.success && userResult.user) {
							// 合并进度数据
							this.userInfo = {
								...userResult.user,
								maxLevel: progressResult.progress.maxCompletedLevel
							}
							// 更新本地存储（保留可能的 role 字段，防止覆盖丢失）
							const merged = { ...user, ...this.userInfo, role: user.role ?? this.userInfo.role }
							uni.setStorageSync('current_user', JSON.stringify(merged))
							this.userInfo = merged
							return
						}
					}
					
					// 降级方案：使用旧API
					const result = await db.getUserById(user.id)
					if (result.success && result.user) {
						const merged = { ...user, ...result.user, role: user.role ?? result.user.role }
						this.userInfo = merged
						uni.setStorageSync('current_user', JSON.stringify(merged))
					} else {
						this.userInfo = user
					}
				}
			},
			chooseAvatar() {
				uni.chooseImage({
					count: 1,
					sizeType: ['compressed'],
					sourceType: ['album', 'camera'],
					success: async (res) => {
						const tempFilePath = res.tempFilePaths[0]
						const result = await db.updateCurrentUserInfo({ avatar: tempFilePath })
						if (result.success) {
							await this.loadUserInfo()
							uni.showToast({ title: '头像已更新', icon: 'success' })
						} else {
							uni.showToast({ title: result.message || '更新失败', icon: 'none' })
						}
					}
				})
			},
			editNickname() {
				uni.showModal({
					title: '修改昵称',
					editable: true,
					placeholderText: '请输入昵称',
					success: async (res) => {
						if (res.confirm && res.content && res.content.trim()) {
							const result = await db.updateCurrentUserInfo({ nickname: res.content.trim() })
							if (result.success) {
								await this.loadUserInfo()
								uni.showToast({ title: '昵称已更新', icon: 'success' })
							} else {
								uni.showToast({ title: result.message || '更新失败', icon: 'none' })
							}
						}
					}
				})
			},
			logout() {
				uni.showModal({
					title: '确认退出',
					content: '确定要退出登录吗？',
					success: (res) => {
						if (res.confirm) {
							db.logout()
							// 退出登录后暂停背景音乐
							if (uni.$bgm) {
								uni.$bgm.pause()
								uni.$bgm.seek(0)
							}
							uni.showToast({ title: '已退出登录', icon: 'success' })
							setTimeout(() => {
								uni.reLaunch({ url: '/pages/login/login' })
							}, 1500)
						}
					}
				})
			}
		}
	}
</script>

<style>
	.container {
		padding: 0;
		font-size: 14px;
		line-height: 24px;
		background-color: #f5f5f5;
		min-height: 100vh;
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

	.content-wrapper {
		position: relative;
		z-index: 1;
		padding-bottom: 120rpx;
	}
	.profile-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 40px 20px;
		background: rgba(255, 255, 255, 0.5);
		margin-bottom: 12px;
	}
	.avatar-wrapper {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.avatar {
		width: 80px;
		height: 80px;
		border-radius: 50%;
		background: rgba(238, 238, 238, 0.5);
	}
	.avatar-default {
		width: 80px;
		height: 80px;
		border-radius: 50%;
		background: rgba(0, 122, 255, 0.5);
		color: #fff;
		font-size: 32px;
		font-weight: bold;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.avatar-tip {
		font-size: 12px;
		color: #999;
		margin-top: 6px;
	}
	.nickname {
		font-size: 20px;
		font-weight: bold;
		color: #333;
		margin-top: 12px;
	}
	.username {
		font-size: 14px;
		color: #999;
		margin-top: 4px;
	}
	.info-list {
		background: rgba(255, 255, 255, 0.5);
		padding: 0 16px;
	}
	.admin-section {
		margin-top: 12px;
	}
	.info-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 16px 0;
		border-bottom: 1px solid #f0f0f0;
	}
	.admin-entry {
		background: linear-gradient(90deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1));
	}
	.admin-arrow {
		color: #667eea;
		font-size: 20px;
	}
	.info-label {
		font-size: 15px;
		color: #333;
	}
	.info-value {
		font-size: 15px;
		color: #666;
	}
	.logout-section {
		padding: 40px 16px;
	}
	.btn-logout {
		width: 25%;
		height: 66rpx;
		line-height: 66rpx;
		background: #FF3B30;
		color: #fff;
		font-size: 32rpx;
		border-radius: 44rpx;
	}
	.btn-logout::after {
		border: none;
	}
</style>

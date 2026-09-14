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
					<text class="info-value admin-arrow">></text>
				</view>
			</view>

			<view class="logout-section">
				<button class="btn-logout" @click="logout">退出登录</button>
			</view>
		</view>

		<!-- 修改昵称弹窗 -->
		<view class="modal-mask" v-if="showNicknameModal" @tap="closeNicknameModal">
			<view class="modal-container" @tap.stop>
				<view class="modal-header">
					<text class="modal-title">修改昵称</text>
					<text class="modal-close" @tap="closeNicknameModal">✕</text>
				</view>
				<view class="modal-body">
					<input
						class="form-input"
						v-model="nicknameInput"
						placeholder="请输入昵称"
						placeholder-class="form-placeholder"
						maxlength="20"
						focus
					/>
				</view>
				<view class="modal-footer">
					<button class="modal-btn btn-cancel" @tap="closeNicknameModal">取消</button>
					<button class="modal-btn btn-confirm" @tap="submitNickname">确定</button>
				</view>
			</view>
		</view>

		<!-- 退出登录确认弹窗 -->
		<view class="modal-mask" v-if="showLogoutModal" @tap="closeLogoutModal">
			<view class="modal-container modal-confirm" @tap.stop>
				<view class="modal-header">
					<text class="modal-title">确认退出</text>
					<text class="modal-close" @tap="closeLogoutModal">✕</text>
				</view>
				<view class="modal-body">
					<text class="modal-text">确定要退出登录吗？</text>
				</view>
				<view class="modal-footer">
					<button class="modal-btn btn-cancel" @tap="closeLogoutModal">取消</button>
					<button class="modal-btn btn-danger" @tap="doLogout">确定</button>
				</view>
			</view>
		</view>
		<tab-bar></tab-bar>
	</view>
</template>

<script>
	import db from '@/utils/db.js'

	export default {
		data() {
			return {
				userInfo: {},
				showNicknameModal: false,
				nicknameInput: '',
				showLogoutModal: false
			}
		},
		computed: {
			nicknameFirstChar() {
				const name = this.userInfo.nickname || this.userInfo.username || '用'
				return name.charAt(0).toUpperCase()
			},
			isAdmin() {
				// 管理员(role=1)与超级管理员(role=2)可见用户管理入口
				return this.userInfo && (this.userInfo.role === 1 || this.userInfo.role === 2)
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
				// 用户管理已作为底部 tab，使用 reLaunch 切换
				uni.reLaunch({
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
				this.nicknameInput = this.userInfo.nickname || ''
				this.showNicknameModal = true
			},
			closeNicknameModal() {
				this.showNicknameModal = false
			},
			async submitNickname() {
				const nickname = this.nicknameInput.trim()
				if (!nickname) {
					uni.showToast({ title: '昵称不能为空', icon: 'none' })
					return
				}
				const result = await db.updateCurrentUserInfo({ nickname })
				if (result.success) {
					this.showNicknameModal = false
					await this.loadUserInfo()
					uni.showToast({ title: '昵称已更新', icon: 'success' })
				} else {
					uni.showToast({ title: result.message || '更新失败', icon: 'none' })
				}
			},
			logout() {
				this.showLogoutModal = true
			},
			closeLogoutModal() {
				this.showLogoutModal = false
			},
			doLogout() {
				this.showLogoutModal = false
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
	}
</script>

<style scoped>
	.container {
		padding: 0;
		font-size: 14px;
		line-height: 24px;
		min-height: 100vh;
		position: relative;
		background:
			radial-gradient(circle at 85% 10%, rgba(244, 147, 251, 0.18) 0%, transparent 45%),
			radial-gradient(circle at 10% 85%, rgba(76, 194, 196, 0.14) 0%, transparent 45%),
			linear-gradient(160deg, #1a1a2e 0%, #16213e 48%, #0f3460 100%);
	}

	.bg-image {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		z-index: 0;
		opacity: 0.35;
	}

	.content-wrapper {
		position: relative;
		z-index: 1;
		width: 100%;
		max-width: 860rpx;
		margin: 0 auto;
		padding: calc(60rpx + env(safe-area-inset-top)) 32rpx calc(180rpx + env(safe-area-inset-bottom));
		box-sizing: border-box;
	}

	@media screen and (min-width: 520px) {
		.content-wrapper {
			max-width: 480px;
		}
		.modal-container {
			max-width: 400px;
		}
	}

	.profile-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 60rpx 40rpx;
		background: rgba(255, 255, 255, 0.1);
		backdrop-filter: blur(24rpx);
		-webkit-backdrop-filter: blur(24rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.15);
		border-radius: 40rpx;
		margin-bottom: 24rpx;
		box-shadow: 0 20rpx 60rpx rgba(0, 0, 0, 0.3);
	}

	.avatar-wrapper {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.avatar {
		width: 180rpx;
		height: 180rpx;
		border-radius: 50%;
		background: rgba(238, 238, 238, 0.3);
		border: 6rpx solid rgba(255, 255, 255, 0.5);
		box-shadow: 0 12rpx 36rpx rgba(102, 126, 234, 0.4);
	}

	.avatar-default {
		width: 180rpx;
		height: 180rpx;
		border-radius: 50%;
		background: linear-gradient(135deg, #667eea, #a66bff);
		color: #fff;
		font-size: 72rpx;
		font-weight: bold;
		display: flex;
		align-items: center;
		justify-content: center;
		border: 6rpx solid rgba(255, 255, 255, 0.5);
		box-shadow: 0 12rpx 36rpx rgba(102, 126, 234, 0.4);
	}

	.avatar-tip {
		font-size: 22rpx;
		color: rgba(255, 255, 255, 0.6);
		margin-top: 14rpx;
	}

	.nickname {
		font-size: 40rpx;
		font-weight: bold;
		background: linear-gradient(135deg, #ffd166, #f093fb, #a66bff);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
		margin-top: 18rpx;
	}

	.username {
		font-size: 26rpx;
		color: rgba(255, 255, 255, 0.6);
		margin-top: 8rpx;
	}

	.info-list {
		background: rgba(255, 255, 255, 0.1);
		backdrop-filter: blur(24rpx);
		-webkit-backdrop-filter: blur(24rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.15);
		border-radius: 28rpx;
		padding: 0 32rpx;
		box-shadow: 0 16rpx 50rpx rgba(0, 0, 0, 0.25);
		overflow: hidden;
	}

	.admin-section {
		margin-top: 24rpx;
	}

	.info-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 34rpx 0;
		border-bottom: 1rpx solid rgba(255, 255, 255, 0.1);
	}

	.info-item:last-child {
		border-bottom: none;
	}

	.admin-entry {
		margin: 0 -30rpx;
		padding: 34rpx 24rpx;
		background: linear-gradient(90deg, rgba(255, 209, 102, 0.12), rgba(166, 107, 255, 0.08));
	}

	.admin-arrow {
		color: #ffd166;
		font-size: 20px;
	}

	.info-label {
		font-size: 30rpx;
		color: rgba(255, 255, 255, 0.85);
	}

	.info-value {
		font-size: 30rpx;
		color: #ffd166;
		font-weight: bold;
	}

	.logout-section {
		padding: 50rpx 0 0;
	}

	.btn-logout {
		width: 60%;
		height: 88rpx;
		line-height: 88rpx;
		background: linear-gradient(135deg, #ff6b6b, #ff4757);
		color: #fff;
		font-size: 30rpx;
		border-radius: 44rpx;
		box-shadow: 0 12rpx 30rpx rgba(255, 71, 87, 0.35);
	}

	.btn-logout::after {
		border: none;
	}

	.btn-logout:active {
		transform: scale(0.97);
	}

	/* 弹窗 — 与全局玻璃拟态暗色主题保持一致 */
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
		max-width: 640rpx;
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

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 32rpx 36rpx;
		border-bottom: 1rpx solid rgba(255, 255, 255, 0.12);
	}

	.modal-title {
		font-size: 34rpx;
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
		padding: 36rpx;
	}

	.modal-text {
		font-size: 29rpx;
		color: rgba(255, 255, 255, 0.7);
		text-align: center;
		line-height: 1.6;
	}

	.form-input {
		width: 100%;
		height: 88rpx;
		background: rgba(255, 255, 255, 0.08);
		border: 1rpx solid rgba(255, 255, 255, 0.16);
		border-radius: 22rpx;
		padding: 0 26rpx;
		font-size: 29rpx;
		color: #fff;
		box-sizing: border-box;
	}

	.form-placeholder {
		color: rgba(255, 255, 255, 0.4);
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

	.btn-danger {
		background: linear-gradient(135deg, #ff6b6b, #ff4757);
		color: #fff;
		box-shadow: 0 10rpx 28rpx rgba(255, 71, 87, 0.4);
	}

	.modal-btn::after {
		border: none;
	}
</style>

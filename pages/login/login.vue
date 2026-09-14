<template>
	<view class="container">
		<view class="bg-decoration">
			<view class="bg-circle circle-1"></view>
			<view class="bg-circle circle-2"></view>
			<view class="bg-circle circle-3"></view>
		</view>

		<view class="login-card">
		<view class="brand">
			<image src="/static/icon/yaya.png" class="brand-icon" />
			<text class="title">{{ isRegister ? '创建账号' : '欢迎回来' }}</text>
			<text class="brand-sub">{{ isRegister ? '加入团子消消乐之旅' : '团子消消乐' }}</text>
		</view>

		<view class="form">
			<view class="input-group">
				<text class="label">用户名</text>
				<input class="input" v-model="username" placeholder="请输入用户名" />
			</view>

			<view class="input-group">
				<text class="label">密码</text>
				<input class="input" v-model="password" password placeholder="请输入密码" />
			</view>

			<view class="input-group" v-if="isRegister">
				<text class="label">确认密码</text>
				<input class="input" v-model="confirmPassword" password placeholder="请再次输入密码" />
			</view>

			<button class="btn-primary" :disabled="loading" @click="handleSubmit">
				{{ loading ? '处理中...' : (isRegister ? '注册' : '登录') }}
			</button>

			<view class="switch-box">
				<text class="switch-text" @click="toggleMode">
					{{ isRegister ? '已有账号？去登录' : '没有账号？去注册' }}
				</text>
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
				isRegister: false,
				loading: false,
				username: '',
				password: '',
				confirmPassword: ''
			}
		},
		methods: {
			toggleMode() {
				this.isRegister = !this.isRegister
				this.username = ''
				this.password = ''
				this.confirmPassword = ''
			},
			async handleSubmit() {
				// 防止重复提交
				if (this.loading) return

				const username = this.username.trim()
				const password = this.password.trim()

				// 基础验证
				if (!username || !password) {
					uni.showToast({ title: '请填写完整信息', icon: 'none' })
					return
				}

				// 用户名格式验证（3-20位字母数字下划线）
				if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
					uni.showToast({ title: '用户名需3-20位字母数字或下划线', icon: 'none' })
					return
				}

				// 密码长度验证
				if (password.length < 6 || password.length > 20) {
					uni.showToast({ title: '密码长度需6-20位', icon: 'none' })
					return
				}

				this.loading = true

				try {
					if (this.isRegister) {
						if (this.password !== this.confirmPassword) {
							uni.showToast({ title: '两次密码不一致', icon: 'none' })
							this.loading = false
							return
						}
						const res = await db.register({ username, password })
						uni.showToast({ title: res.message, icon: res.success ? 'success' : 'none' })
						if (res.success) {
							this.isRegister = false
							this.password = ''
							this.confirmPassword = ''
						}
					} else {
						const res = await db.login(username, password)
						uni.showToast({ title: res.message, icon: res.success ? 'success' : 'none' })
						if (res.success) {
							this.password = ''
							// 登录成功后开始播放背景音乐
							if (uni.$bgm) {
								uni.$bgm.play()
							}
							// 根据角色跳转：超级管理员无游戏页，去排行榜
							const target = res.user && res.user.role === 2 ? '/pages/rank/rank' : '/pages/game/game'
							uni.reLaunch({ url: target })
						}
					}
				} catch (error) {
					uni.showToast({ title: '操作失败，请重试', icon: 'none' })
				} finally {
					this.loading = false
				}
			}
		}
	}
</script>

<style scoped>
	.container {
		min-height: 100vh;
		position: relative;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: calc(40rpx + env(safe-area-inset-top)) 40rpx calc(40rpx + env(safe-area-inset-bottom));
		box-sizing: border-box;
		background:
			radial-gradient(circle at 80% 15%, rgba(244, 147, 251, 0.22) 0%, transparent 50%),
			radial-gradient(circle at 15% 80%, rgba(102, 126, 234, 0.25) 0%, transparent 50%),
			linear-gradient(160deg, #1a1a2e 0%, #16213e 48%, #0f3460 100%);
	}

	.bg-decoration {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bg-circle {
		position: absolute;
		border-radius: 50%;
		opacity: 0.18;
	}

	.bg-circle.circle-1 {
		width: 420rpx;
		height: 420rpx;
		background: linear-gradient(135deg, #667eea, #764ba2);
		top: -120rpx;
		left: -120rpx;
		animation: floaty 6s ease-in-out infinite;
	}

	.bg-circle.circle-2 {
		width: 320rpx;
		height: 320rpx;
		background: linear-gradient(135deg, #f093fb, #f5576c);
		bottom: -80rpx;
		right: -80rpx;
		animation: floaty 7s ease-in-out infinite reverse;
	}

	.bg-circle.circle-3 {
		width: 200rpx;
		height: 200rpx;
		background: linear-gradient(135deg, #4ecdc4, #44b3ab);
		top: 45%;
		left: -60rpx;
		animation: floaty 8s ease-in-out infinite;
	}

	@keyframes floaty {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(-40rpx); }
	}

	.login-card {
		position: relative;
		z-index: 1;
		width: 100%;
		max-width: 560rpx;
		background: rgba(255, 255, 255, 0.12);
		backdrop-filter: blur(30rpx);
		-webkit-backdrop-filter: blur(30rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.2);
		border-radius: 48rpx;
		padding: 60rpx 50rpx;
		box-shadow: 0 30rpx 80rpx rgba(0, 0, 0, 0.4);
		animation: scaleUp 0.4s ease-out;
		box-sizing: border-box;
	}

	@media screen and (min-width: 520px) {
		.login-card {
			max-width: 400px;
		}
	}

	@keyframes scaleUp {
		from { opacity: 0; transform: scale(0.92) translateY(30rpx); }
		to { opacity: 1; transform: scale(1) translateY(0); }
	}

	.brand {
		text-align: center;
		margin-bottom: 48rpx;
	}

	.brand-icon {
		width: 96rpx;
		height: 96rpx;
		margin-bottom: 12rpx;
	}

	.title {
		display: block;
		font-size: 48rpx;
		font-weight: bold;
		background: linear-gradient(135deg, #ffd166, #f093fb, #a66bff);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
	}

	.brand-sub {
		display: block;
		margin-top: 12rpx;
		font-size: 26rpx;
		color: rgba(255, 255, 255, 0.65);
		letter-spacing: 2rpx;
	}

	.input-group {
		margin-bottom: 28rpx;
	}

	.label {
		display: block;
		font-size: 26rpx;
		color: rgba(255, 255, 255, 0.8);
		margin-bottom: 12rpx;
		font-weight: 500;
	}

	.input {
		height: 92rpx;
		border: 2rpx solid rgba(255, 255, 255, 0.15);
		border-radius: 24rpx;
		padding: 0 26rpx;
		font-size: 30rpx;
		background: rgba(255, 255, 255, 0.1);
		color: #fff;
		transition: all 0.25s ease;
	}

	.input:focus {
		border-color: rgba(166, 107, 255, 0.8);
		background: rgba(255, 255, 255, 0.15);
		box-shadow: 0 0 0 6rpx rgba(166, 107, 255, 0.15);
	}

	.btn-primary {
		margin-top: 20rpx;
		background: linear-gradient(135deg, #667eea 0%, #a66bff 100%);
		color: #fff;
		height: 96rpx;
		line-height: 96rpx;
		border-radius: 48rpx;
		font-size: 34rpx;
		font-weight: bold;
		box-shadow: 0 14rpx 36rpx rgba(102, 126, 234, 0.4);
		transition: all 0.2s ease;
	}

	.btn-primary::after {
		border: none;
	}

	.btn-primary:active {
		transform: scale(0.97);
		box-shadow: 0 8rpx 28rpx rgba(102, 126, 234, 0.5);
	}

	.btn-primary[disabled] {
		opacity: 0.7;
		background: linear-gradient(135deg, #667eea, #a66bff);
	}

	.switch-box {
		text-align: center;
		margin-top: 28rpx;
	}

	.switch-text {
		font-size: 27rpx;
		color: rgba(255, 255, 255, 0.75);
	}
</style>

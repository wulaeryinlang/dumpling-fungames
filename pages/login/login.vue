<template>
	<view class="container">
		<view class="header">
			<text class="title">{{ isRegister ? '注册' : '登录' }}</text>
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
							uni.switchTab({ url: '/pages/game/game' })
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

<style>
	.container {
		padding: 40px 30px;
	}
	.header {
		text-align: center;
		margin-bottom: 40px;
	}
	.title {
		font-size: 28px;
		font-weight: bold;
		color: #333;
	}
	.form {
		background: #fff;
		border-radius: 12px;
		padding: 24px;
		box-shadow: 0 2px 8px rgba(0,0,0,0.05);
	}
	.input-group {
		margin-bottom: 18px;
	}
	.label {
		display: block;
		font-size: 14px;
		color: #666;
		margin-bottom: 6px;
	}
	.input {
		height: 44px;
		border: 1px solid #e5e5e5;
		border-radius: 8px;
		padding: 0 12px;
		font-size: 14px;
		background: #fafafa;
	}
	.btn-primary {
		margin-top: 10px;
		background: #007AFF;
		color: #fff;
		height: 46px;
		line-height: 46px;
		border-radius: 8px;
		font-size: 16px;
	}
	.switch-box {
		text-align: center;
		margin-top: 16px;
	}
	.switch-text {
		font-size: 14px;
		color: #007AFF;
	}
</style>

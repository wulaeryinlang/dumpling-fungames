// API 基础地址配置
export const API_BASE_URL = 'http://localhost:3000/api'
const CURRENT_USER_KEY = 'current_user'

export default {
	// 用户注册
	async register(user) {
		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/register`,
				method: 'POST',
				header: {
					'Content-Type': 'application/json'
				},
				data: {
					username: user.username,
					password: user.password
				}
			})

			const result = res.data
			return {
				success: result.success,
				message: result.message || '注册成功'
			}
		} catch (error) {
			console.error('注册请求失败:', error)
			// 处理 HTTP 错误状态码
			if (error.statusCode === 409) {
				return { success: false, message: '用户名已存在' }
			}
			if (error.statusCode === 400) {
				return { success: false, message: error.data?.message || '请求参数错误' }
			}
			return { success: false, message: '网络错误，请检查服务器连接' }
		}
	},

	// 用户登录
	async login(username, password) {
		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/login`,
				method: 'POST',
				header: {
					'Content-Type': 'application/json'
				},
				data: {
					username: username,
					password: password
				}
			})

			const result = res.data
			if (result.success && result.data) {
				// 清除旧的关卡进度缓存（避免切换账号后显示上一个账号的数据）
				uni.removeStorageSync('match3_max_level')
				uni.removeStorageSync('match3_max_unlocked')
				// 清除每关星星缓存
				for (let i = 0; i < 100; i++) {
					uni.removeStorageSync(`match3_level_stars_${i}`)
				}
				// 保存当前用户信息到本地
				uni.setStorageSync(CURRENT_USER_KEY, JSON.stringify(result.data))
				return {
					success: true,
					message: result.message || '登录成功',
					user: result.data
				}
			}
			return {
				success: false,
				message: result.message || '登录失败'
			}
		} catch (error) {
			console.error('登录请求失败:', error)
			// 处理 HTTP 错误状态码
			if (error.statusCode === 401) {
				return { success: false, message: '用户名或密码错误' }
			}
			if (error.statusCode === 400) {
				return { success: false, message: error.data?.message || '请求参数错误' }
			}
			return { success: false, message: '网络错误，请检查服务器连接' }
		}
	},

	// 用户登出
	logout() {
		uni.removeStorageSync(CURRENT_USER_KEY)
	},

	// 获取当前登录用户
	getCurrentUser() {
		try {
			const data = uni.getStorageSync(CURRENT_USER_KEY)
			return data ? JSON.parse(data) : null
		} catch (e) {
			return null
		}
	},

	// 更新当前用户信息
	async updateCurrentUserInfo(info) {
		const current = this.getCurrentUser()
		if (!current) {
			return { success: false, message: '未登录' }
		}

		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/user/${current.id}`,
				method: 'PUT',
				header: {
					'Content-Type': 'application/json'
				},
				data: info
			})

			const result = res.data
			if (result.success) {
				// 更新本地存储的用户信息
				const updatedUser = { ...current, ...info }
				uni.setStorageSync(CURRENT_USER_KEY, JSON.stringify(updatedUser))
			}
			return {
				success: result.success,
				message: result.message
			}
		} catch (error) {
			console.error('更新用户信息失败:', error)
			return { success: false, message: '网络错误，请检查服务器连接' }
		}
	},

	// 获取用户信息（根据用户ID）
	async getUserById(userId) {
		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/user/${userId}`,
				method: 'GET'
			})

			const result = res.data
			return {
				success: result.success,
				message: result.message,
				user: result.data
			}
		} catch (error) {
			console.error('获取用户信息失败:', error)
			return { success: false, message: '网络错误，请检查服务器连接' }
		}
	},

	// 获取用户关卡进度
	async getUserProgress(userId) {
		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/user/${userId}/progress`,
				method: 'GET'
			})

			const result = res.data
			return {
				success: result.success,
				message: result.message,
				progress: result.data
			}
		} catch (error) {
			console.error('获取关卡进度失败:', error)
			return { success: false, message: '网络错误，请检查服务器连接' }
		}
	},

	// 提交关卡通关记录
	async submitLevelComplete(userId, level, score, stars = 0) {
		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/user/${userId}/level-complete`,
				method: 'POST',
				header: {
					'Content-Type': 'application/json'
				},
				data: { level, score, stars }
			})
			const result = res.data
			return {
				success: result.success,
				message: result.message,
				data: result.data
			}
		} catch (error) {
			console.error('db.js 提交通关记录失败:', error)
			return { success: false, message: '网络错误，请检查服务器连接: ' + error.message }
		}
	},

	// 提交无尽模式分数
	async submitEndlessScore(userId, score) {
		try {
			const res = await uni.request({
				url: `${API_BASE_URL}/user/${userId}/endless-score`,
				method: 'POST',
				header: {
					'Content-Type': 'application/json'
				},
				data: { score }
			})
			const result = res.data
			return {
				success: result.success,
				message: result.message,
				data: result.data
			}
		} catch (error) {
			console.error('db.js 提交无尽模式分数失败:', error)
			return { success: false, message: '网络错误，请检查服务器连接: ' + error.message }
		}
	}
}

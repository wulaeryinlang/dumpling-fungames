<template>
	<view class="admin-container" v-if="isAdmin">
		<view class="header">
			<view class="title">用户管理</view>
			<view class="subtitle">{{ isSuperAdmin ? '超级管理员专属' : '管理员（只读）' }} · 共 {{ total }} 人</view>
		</view>

		<view class="page-inner">
		<view class="toolbar">
			<view class="search-bar">
				<input 
					class="search-input" 
					v-model="keyword" 
					placeholder="搜索用户名或昵称"
					@confirm="fetchUsers"
				/>
				<button class="search-btn" @tap="fetchUsers">搜索</button>
			</view>
			<button class="add-btn" v-if="isSuperAdmin" @tap="openAddModal">+ 新增用户</button>
		</view>

		<scroll-view scroll-y class="users-list">
			<view 
				v-for="user in users" 
				:key="user.id"
				class="user-card"
				:class="{ 'super-admin': user.role === 2 }"
			>
				<view class="user-info">
					<image 
						class="user-avatar" 
						:src="user.avatar || '/static/avatar/default.png'" 
						mode="aspectFill"
					></image>
					<view class="user-detail">
						<view class="user-name-row">
							<text class="nickname">{{ user.nickname || user.username }}</text>
							<view class="role-tag" :class="getRoleClass(user.role)">
								{{ getRoleText(user.role) }}
							</view>
						</view>
						<text class="username">@{{ user.username }}</text>
						<text class="level">最高通关: {{ user.max_level > 0 ? '第 ' + user.max_level + ' 关' : '未通关' }}</text>
					</view>
				</view>
				
				<view class="user-status">
					<view 
						class="status-dot" 
						:class="user.status === 1 ? 'active' : 'disabled'"
					></view>
					<text class="status-text">{{ user.status === 1 ? '正常' : '已禁用' }}</text>
				</view>

				<view class="user-actions" v-if="isSuperAdmin">
					<button 
						class="action-btn" 
						:class="user.status === 1 ? 'btn-disable' : 'btn-enable'"
						@tap="toggleStatus(user)"
					>
						{{ user.status === 1 ? '禁用' : '启用' }}
					</button>
					<button class="action-btn btn-edit" @tap="openEditModal(user)">
						编辑
					</button>
					<button class="action-btn btn-delete" @tap="deleteUser(user)">
						删除
					</button>
				</view>
				<view class="super-admin-badge" v-else>
					<text>🔒 只读</text>
				</view>
			</view>

			<view class="loading-row" v-if="loading">
				<text>加载中...</text>
			</view>

			<view class="empty-row" v-if="!loading && users.length === 0">
				<text class="empty-icon">👥</text>
				<text class="empty-text">暂无用户</text>
			</view>
		</scroll-view>

		<view class="pagination" v-if="total > pageSize">
			<button 
				class="page-btn" 
				:disabled="currentPage <= 1"
				@tap="prevPage"
			>上一页</button>
			<text class="page-info">{{ currentPage }} / {{ totalPages }}</text>
			<button
				class="page-btn"
				:disabled="currentPage >= totalPages"
				@tap="nextPage"
			>下一页</button>
		</view>
		</view>
	</view>

	<view class="denied-container" v-else>
		<view class="denied-icon">🚫</view>
		<view class="denied-title">无权限访问</view>
		<view class="denied-desc">该页面仅管理员可见</view>
		<button class="denied-btn" @tap="goHome">返回首页</button>
	</view>

	<tab-bar></tab-bar>

	<!-- 新增/编辑弹窗 -->
	<view class="modal-mask" v-if="showModal" @tap="closeModal">
		<view class="modal-container" @tap.stop>
			<view class="modal-header">
				<text class="modal-title">{{ modalMode === 'add' ? '新增用户' : '编辑用户' }}</text>
				<text class="modal-close" @tap="closeModal">✕</text>
			</view>

			<scroll-view scroll-y class="modal-body">
				<view class="form-item">
					<text class="form-label">用户名 *</text>
					<input 
						class="form-input" 
						v-model="form.username" 
						placeholder="请输入用户名（3-32字符）"
						:disabled="modalMode === 'edit'"
					/>
				</view>

				<view class="form-item">
					<text class="form-label">密码 {{ modalMode === 'edit' ? '(留空则不修改)' : '*' }}</text>
					<input 
						class="form-input" 
						v-model="form.password" 
						type="password"
						:placeholder="modalMode === 'edit' ? '不修改请留空' : '请输入密码（至少6位）'"
					/>
				</view>

				<view class="form-item">
					<text class="form-label">昵称</text>
					<input 
						class="form-input" 
						v-model="form.nickname" 
						placeholder="请输入昵称"
					/>
				</view>

				<view class="form-item">
					<text class="form-label">角色</text>
					<view class="radio-group">
						<view 
							class="radio-item" 
							:class="{ active: form.role === 0 }"
							@tap="form.role = 0"
						>
							<view class="radio-dot" :class="{ checked: form.role === 0 }"></view>
							<text>普通用户</text>
						</view>
						<view 
							class="radio-item" 
							:class="{ active: form.role === 1 }"
							@tap="form.role = 1"
						>
							<view class="radio-dot" :class="{ checked: form.role === 1 }"></view>
							<text>管理员</text>
						</view>
					</view>
				</view>

				<view class="form-item" v-if="modalMode === 'edit'">
					<text class="form-label">最高通关关卡</text>
					<input 
						class="form-input" 
						v-model.number="form.max_level_display" 
						type="number"
						placeholder="输入关卡号（如5表示第5关，0表示未通关）"
					/>
					<text class="form-tip">提示：输入关卡号，如输入5表示通关到第5关</text>
				</view>

				<view class="form-item">
					<text class="form-label">状态</text>
					<view class="radio-group">
						<view 
							class="radio-item" 
							:class="{ active: form.status === 1 }"
							@tap="form.status = 1"
						>
							<view class="radio-dot" :class="{ checked: form.status === 1 }"></view>
							<text>正常</text>
						</view>
						<view 
							class="radio-item" 
							:class="{ active: form.status === 0 }"
							@tap="form.status = 0"
						>
							<view class="radio-dot" :class="{ checked: form.status === 0 }"></view>
							<text>禁用</text>
						</view>
					</view>
				</view>
			</scroll-view>

			<view class="modal-footer">
				<button class="modal-btn btn-cancel" @tap="closeModal">取消</button>
				<button class="modal-btn btn-confirm" @tap="submitForm" :disabled="submitting">
					{{ submitting ? '提交中...' : '确认' }}
				</button>
			</view>
		</view>
	</view>
</template>

<script>
	import db, { API_BASE_URL } from '@/utils/db.js'

	const defaultForm = () => ({
		id: null,
		username: '',
		password: '',
		nickname: '',
		role: 0,
		status: 1,
		max_level: 0,
		max_level_display: 0
	})

	export default {
		data() {
				return {
					users: [],
					loading: false,
					keyword: '',
					currentPage: 1,
					pageSize: 20,
					total: 0,
					role: 0,
					isAdmin: false,
					showModal: false,
					modalMode: 'add',
					form: defaultForm(),
					submitting: false
				}
			},
			computed: {
				totalPages() {
					return Math.ceil(this.total / this.pageSize)
				},
				// 是否有用户管理访问权限（管理员 role=1 或超级管理员 role=2）
				isSuperAdmin() {
					return this.role === 2
				}
			},
			onShow() {
				this.checkAdmin()
				if (this.isAdmin) {
					this.fetchUsers()
				}
			},
			methods: {
				checkAdmin() {
					const user = db.getCurrentUser()
					this.role = user ? user.role : 0
					// 管理员与超级管理员均可查看
					this.isAdmin = !!user && (user.role === 1 || user.role === 2)
				},

			goHome() {
				uni.reLaunch({
					url: this.role === 2 ? '/pages/rank/rank' : '/pages/game/game'
				})
			},

			async fetchUsers() {
				this.loading = true
				try {
					const res = await uni.request({
						url: `${API_BASE_URL}/admin/users`,
						method: 'GET',
						data: {
							page: this.currentPage,
							pageSize: this.pageSize,
							keyword: this.keyword
						}
					})

					if (res.data.success) {
						this.users = res.data.data.users || []
						this.total = res.data.data.total || 0
					} else {
						console.error('获取用户列表失败:', res.data.message)
						uni.showToast({
							title: res.data.message || '获取失败',
							icon: 'none'
						})
					}
				} catch (error) {
					console.error('获取用户列表失败:', error)
					uni.showToast({
						title: '网络错误',
						icon: 'none'
					})
				} finally {
					this.loading = false
				}
			},

			async toggleStatus(user) {
				const newStatus = user.status === 1 ? 0 : 1
				const actionText = newStatus === 1 ? '启用' : '禁用'
				
				uni.showModal({
					title: '确认' + actionText,
					content: `确定要${actionText}用户「${user.nickname || user.username}」吗？`,
					success: async (res) => {
						if (res.confirm) {
							try {
								const response = await uni.request({
									url: `${API_BASE_URL}/admin/user/${user.id}/status`,
									method: 'PUT',
									data: { status: newStatus }
								})

								if (response.data.success) {
									user.status = newStatus
									uni.showToast({
										title: actionText + '成功',
										icon: 'success'
									})
								} else {
									uni.showToast({
										title: response.data.message || actionText + '失败',
										icon: 'none'
									})
								}
							} catch (error) {
								uni.showToast({
									title: '网络错误',
									icon: 'none'
								})
							}
						}
					}
				})
			},

			openAddModal() {
				this.modalMode = 'add'
				this.form = defaultForm()
				this.showModal = true
			},

			openEditModal(user) {
				this.modalMode = 'edit'
				this.form = {
					id: user.id,
					username: user.username,
					password: '',
					nickname: user.nickname || '',
					role: user.role,
					status: user.status,
					max_level: user.max_level,
					max_level_display: user.max_level > 0 ? user.max_level : 0
				}
				this.showModal = true
			},

			closeModal() {
				this.showModal = false
				this.form = defaultForm()
			},

			async submitForm() {
				if (this.submitting) return

				// 校验
				if (!this.form.username || this.form.username.length < 3) {
					uni.showToast({ title: '用户名长度至少3位', icon: 'none' })
					return
				}
				if (this.modalMode === 'add' && (!this.form.password || this.form.password.length < 6)) {
					uni.showToast({ title: '密码长度至少6位', icon: 'none' })
					return
				}
				if (this.form.password && this.form.password.length < 6) {
					uni.showToast({ title: '密码长度至少6位', icon: 'none' })
					return
				}

				this.submitting = true
				try {
					if (this.modalMode === 'add') {
						const res = await uni.request({
							url: `${API_BASE_URL}/admin/user`,
							method: 'POST',
							header: { 'Content-Type': 'application/json' },
							data: {
								username: this.form.username,
								password: this.form.password,
								nickname: this.form.nickname,
								role: this.form.role,
								status: this.form.status
							}
						})
						if (res.data.success) {
							uni.showToast({ title: '创建成功', icon: 'success' })
							this.closeModal()
							this.fetchUsers()
						} else {
							uni.showToast({ title: res.data.message || '创建失败', icon: 'none' })
						}
					} else {
						const displayLevel = this.form.max_level_display || 0
						// 用户输入关卡号，发送关卡数（0表示未通关）
						const levelNumber = displayLevel > 0 ? displayLevel : 0
						const updateData = {
							nickname: this.form.nickname,
							role: this.form.role,
							status: this.form.status,
							max_level: levelNumber
						}
						if (this.form.password) {
							updateData.password = this.form.password
						}
						const res = await uni.request({
							url: `${API_BASE_URL}/admin/user/${this.form.id}`,
							method: 'PUT',
							header: { 'Content-Type': 'application/json' },
							data: updateData
						})
						if (res.data.success) {
							uni.showToast({ title: '更新成功', icon: 'success' })
							this.closeModal()
							this.fetchUsers()
						} else {
							uni.showToast({ title: res.data.message || '更新失败', icon: 'none' })
						}
					}
				} catch (error) {
					uni.showToast({ title: '网络错误', icon: 'none' })
				} finally {
					this.submitting = false
				}
			},

			async deleteUser(user) {
				uni.showModal({
					title: '确认删除',
					content: `确定要删除用户「${user.nickname || user.username}」吗？此操作不可恢复！`,
					confirmColor: '#FF6B6B',
					success: async (res) => {
						if (res.confirm) {
							try {
								const response = await uni.request({
									url: `${API_BASE_URL}/admin/user/${user.id}`,
									method: 'DELETE'
								})

								if (response.data.success) {
									this.users = this.users.filter(u => u.id !== user.id)
									this.total = Math.max(0, this.total - 1)
									uni.showToast({
										title: '删除成功',
										icon: 'success'
									})
								} else {
									uni.showToast({
										title: response.data.message || '删除失败',
										icon: 'none'
									})
								}
							} catch (error) {
								uni.showToast({
									title: '网络错误',
									icon: 'none'
								})
							}
						}
					}
				})
			},

			prevPage() {
				if (this.currentPage > 1) {
					this.currentPage--
					this.fetchUsers()
				}
			},

			nextPage() {
				if (this.currentPage < this.totalPages) {
					this.currentPage++
					this.fetchUsers()
				}
			},

			getRoleClass(role) {
				if (role === 2) return 'role-super'
				if (role === 1) return 'role-admin'
				return 'role-user'
			},

			getRoleText(role) {
				if (role === 2) return '超级管理员'
				if (role === 1) return '管理员'
				return '普通用户'
			}
		}
	}
</script>

<style scoped>
	.admin-container {
		min-height: 100vh;
		background:
			radial-gradient(circle at 85% 8%, rgba(244, 147, 251, 0.14) 0%, transparent 45%),
			radial-gradient(circle at 10% 85%, rgba(76, 194, 196, 0.1) 0%, transparent 45%),
			linear-gradient(160deg, #1a1a2e 0%, #16213e 48%, #0f3460 100%);
		padding-bottom: calc(160rpx + env(safe-area-inset-bottom));
	}

	.header {
		padding: calc(40rpx + env(safe-area-inset-top)) 40rpx 40rpx;
		text-align: center;
		background:
			radial-gradient(circle at 80% 20%, rgba(255,255,255,0.12) 0%, transparent 40%),
			linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		border-bottom: 1rpx solid rgba(255, 255, 255, 0.12);
	}

	.title {
		font-size: 48rpx;
		font-weight: bold;
		color: #fff;
	}

	.subtitle {
		font-size: 24rpx;
		color: rgba(255, 255, 255, 0.85);
		margin-top: 8rpx;
	}

	/* 居中限宽内容列：宽屏下保持手机比例 */
	.page-inner {
		width: 100%;
		max-width: 860rpx;
		margin: 0 auto;
		padding: 24rpx 24rpx 0;
		box-sizing: border-box;
	}

	@media screen and (min-width: 520px) {
		.page-inner {
			max-width: 480px;
		}
		.modal-container {
			max-width: 420px;
		}
	}

	.toolbar {
		background: rgba(255, 255, 255, 0.06);
		backdrop-filter: blur(16rpx);
		-webkit-backdrop-filter: blur(16rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.1);
		border-radius: 24rpx;
		padding: 24rpx;
		margin-bottom: 24rpx;
		box-sizing: border-box;
	}

	.search-bar {
		display: flex;
		gap: 16rpx;
		margin-bottom: 20rpx;
	}

	.search-input {
		flex: 1;
		height: 80rpx;
		background: rgba(255, 255, 255, 0.1);
		border: 1rpx solid rgba(255, 255, 255, 0.14);
		border-radius: 40rpx;
		padding: 0 30rpx;
		font-size: 28rpx;
		color: #fff;
	}

	.search-btn {
		height: 80rpx;
		padding: 0 40rpx;
		background: linear-gradient(135deg, #667eea, #a66bff);
		color: #fff;
		font-size: 28rpx;
		border-radius: 40rpx;
		line-height: 80rpx;
		box-shadow: 0 8rpx 24rpx rgba(102, 126, 234, 0.35);
	}

	.search-btn::after {
		border: none;
	}

	.add-btn {
		height: 80rpx;
		line-height: 80rpx;
		background: linear-gradient(135deg, #ffd166, #ffa000);
		color: #333;
		font-size: 28rpx;
		font-weight: bold;
		border-radius: 40rpx;
		box-shadow: 0 8rpx 24rpx rgba(255, 193, 7, 0.3);
	}

	.add-btn::after {
		border: none;
	}

	.users-list {
		padding: 0;
		max-height: calc(100vh - 480rpx);
	}

	.user-card {
		background: rgba(255, 255, 255, 0.08);
		backdrop-filter: blur(16rpx);
		-webkit-backdrop-filter: blur(16rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.14);
		border-radius: 24rpx;
		padding: 30rpx;
		margin-bottom: 22rpx;
		display: flex;
		flex-direction: column;
		gap: 20rpx;
		box-shadow: 0 10rpx 36rpx rgba(0, 0, 0, 0.25);
	}

	.user-card.super-admin {
		border: 3rpx solid #ab47bc;
	}

	.user-info {
		display: flex;
		gap: 20rpx;
	}

	.user-avatar {
		width: 100rpx;
		height: 100rpx;
		border-radius: 50%;
		background: rgba(238, 238, 238, 0.3);
		border: 4rpx solid rgba(255, 255, 255, 0.4);
		box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.2);
	}

	.user-detail {
		flex: 1;
		display: flex;
		flex-direction: column;
	}

	.user-name-row {
		display: flex;
		align-items: center;
		gap: 16rpx;
	}

	.nickname {
		font-size: 32rpx;
		font-weight: bold;
		color: #fff;
	}

	.username {
		font-size: 26rpx;
		color: rgba(255, 255, 255, 0.55);
		margin-top: 4rpx;
	}

	.level {
		font-size: 24rpx;
		color: #f093fb;
		margin-top: 8rpx;
	}

	.role-tag {
		padding: 4rpx 16rpx;
		border-radius: 20rpx;
		font-size: 22rpx;
	}

	.role-super {
		background: rgba(171, 71, 188, 0.3);
		color: #f3b6ff;
	}

	.role-admin {
		background: rgba(66, 165, 245, 0.3);
		color: #9dd6ff;
	}

	.role-user {
		background: rgba(102, 187, 106, 0.25);
		color: #c8f0ca;
	}

	.user-status {
		display: flex;
		align-items: center;
		gap: 10rpx;
		padding-top: 10rpx;
		border-top: 1rpx solid rgba(255, 255, 255, 0.1);
	}

	.status-dot {
		width: 16rpx;
		height: 16rpx;
		border-radius: 50%;
	}

	.status-dot.active {
		background: #66bb6a;
		box-shadow: 0 0 10rpx rgba(102, 187, 106, 0.7);
	}

	.status-dot.disabled {
		background: #ff6b6b;
		box-shadow: 0 0 10rpx rgba(255, 107, 107, 0.7);
	}

	.status-text {
		font-size: 26rpx;
		color: rgba(255, 255, 255, 0.8);
	}

	.user-actions {
		display: flex;
		gap: 12rpx;
		padding-top: 10rpx;
	}

	.action-btn {
		flex: 1;
		height: 72rpx;
		line-height: 72rpx;
		border-radius: 36rpx;
		font-size: 26rpx;
	}

	.btn-disable {
		background: rgba(255, 255, 255, 0.08);
		color: #ff8a8a;
		border: 2rpx solid rgba(255, 107, 107, 0.5);
	}

	.btn-enable {
		background: linear-gradient(135deg, #66bb6a, #4caf50);
		color: #fff;
	}

	.btn-edit {
		background: linear-gradient(135deg, #42a5f5, #2196f3);
		color: #fff;
	}

	.btn-delete {
		background: linear-gradient(135deg, #ff7a7a, #ef5350);
		color: #fff;
	}

	.action-btn::after {
		border: none;
	}

	.super-admin-badge {
		padding-top: 10rpx;
		text-align: right;
		font-size: 24rpx;
		color: #f3b6ff;
	}

	.loading-row, .empty-row {
		text-align: center;
		padding: 60rpx;
		color: rgba(255, 255, 255, 0.6);
	}

	.empty-icon {
		font-size: 60rpx;
		display: block;
		margin-bottom: 16rpx;
	}

	.empty-text {
		font-size: 28rpx;
		color: rgba(255, 255, 255, 0.7);
	}

	.pagination {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 30rpx;
		margin-top: 24rpx;
		padding: 24rpx;
		background: rgba(255, 255, 255, 0.06);
		backdrop-filter: blur(16rpx);
		-webkit-backdrop-filter: blur(16rpx);
		border: 1rpx solid rgba(255, 255, 255, 0.1);
		border-radius: 24rpx;
		box-sizing: border-box;
	}

	.page-btn {
		padding: 16rpx 32rpx;
		background: rgba(255, 255, 255, 0.12);
		color: #fff;
		font-size: 28rpx;
		border-radius: 30rpx;
	}

	.page-btn[disabled] {
		background: rgba(255, 255, 255, 0.06);
		color: rgba(255, 255, 255, 0.3);
	}

	.page-btn::after {
		border: none;
	}

	.page-info {
		font-size: 28rpx;
		color: rgba(255, 255, 255, 0.8);
	}

	.denied-container {
		min-height: 100vh;
		background:
			radial-gradient(circle at 80% 15%, rgba(244, 147, 251, 0.18) 0%, transparent 45%),
			linear-gradient(160deg, #1a1a2e 0%, #16213e 48%, #0f3460 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 40rpx;
	}

	.denied-icon {
		font-size: 120rpx;
		margin-bottom: 30rpx;
	}

	.denied-title {
		font-size: 40rpx;
		font-weight: bold;
		color: #fff;
		margin-bottom: 20rpx;
	}

	.denied-desc {
		font-size: 28rpx;
		color: rgba(255, 255, 255, 0.6);
		margin-bottom: 50rpx;
	}

	.denied-btn {
		padding: 20rpx 60rpx;
		background: linear-gradient(135deg, #667eea, #a66bff);
		color: #fff;
		font-size: 30rpx;
		border-radius: 40rpx;
		box-shadow: 0 12rpx 30rpx rgba(102, 126, 234, 0.35);
	}

	.denied-btn::after {
		border: none;
	}

	/* 弹窗样式 — 与全局玻璃拟态暗色主题保持一致 */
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
	}

	.modal-container {
		width: 100%;
		max-width: 700rpx;
		max-height: 86vh;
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
		padding: 28rpx 36rpx 12rpx;
		max-height: 58vh;
	}

	.form-item {
		margin-bottom: 26rpx;
	}

	.form-label {
		display: block;
		font-size: 27rpx;
		color: rgba(255, 255, 255, 0.85);
		margin-bottom: 14rpx;
	}

	.form-input {
		width: 100%;
		height: 84rpx;
		background: rgba(255, 255, 255, 0.08);
		border: 1rpx solid rgba(255, 255, 255, 0.16);
		border-radius: 22rpx;
		padding: 0 26rpx;
		font-size: 28rpx;
		color: #fff;
		box-sizing: border-box;
		transition: all 0.25s ease;
	}

	.form-input:focus {
		border-color: #a66bff;
		background: rgba(255, 255, 255, 0.12);
	}

	.form-input[disabled] {
		background: rgba(255, 255, 255, 0.06);
		color: rgba(255, 255, 255, 0.4);
	}

	.form-tip {
		font-size: 23rpx;
		color: rgba(255, 255, 255, 0.5);
		margin-top: 10rpx;
	}

	.radio-group {
		display: flex;
		gap: 20rpx;
	}

	.radio-item {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12rpx;
		height: 84rpx;
		background: rgba(255, 255, 255, 0.08);
		border: 1rpx solid rgba(255, 255, 255, 0.16);
		border-radius: 22rpx;
		font-size: 28rpx;
		color: rgba(255, 255, 255, 0.7);
		transition: all 0.25s ease;
	}

	.radio-item.active {
		background: rgba(102, 126, 234, 0.18);
		color: #aab6ff;
		border-color: #667eea;
	}

	.radio-dot {
		width: 30rpx;
		height: 30rpx;
		border-radius: 50%;
		border: 2rpx solid rgba(255, 255, 255, 0.5);
		position: relative;
	}

	.radio-dot.checked {
		border-color: #a66bff;
	}

	.radio-dot.checked::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 18rpx;
		height: 18rpx;
		border-radius: 50%;
		background: linear-gradient(135deg, #667eea, #a66bff);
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

	.btn-confirm[disabled] {
		background: linear-gradient(135deg, #3a4073, #5a4a8a);
		box-shadow: none;
	}

	.modal-btn::after {
		border: none;
	}
</style>
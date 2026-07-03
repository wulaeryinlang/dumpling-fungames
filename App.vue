<template>
  <view></view>
</template>

<script>
	export default {
		onLaunch() {
			this.initBgm()
		},
		methods: {
			initBgm() {
				const bgm = uni.createInnerAudioContext()
				bgm.src = '/static/bgm/《冰原星炬》.m4a'
				bgm.loop = true
				bgm.volume = 0.5
				uni.$bgm = bgm
			}
		}
	}
</script>

<style lang="scss">
	/*每个页面公共css */
	@import "@/uni_modules/uni-scss/index.scss";
	/* #ifndef APP-NVUE */
	// 设置整个项目的背景色
	page {
		background-color: #f5f5f5;
	}

	/* #endif */
	.example-info {
		font-size: 14px;
		color: #333;
		padding: 10px;
	}
</style>

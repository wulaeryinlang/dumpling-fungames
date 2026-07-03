class AudioManager {
  private enabled: boolean = true
  private audioContext: AudioContext | null = null

  private getContext(): AudioContext | null {
    if (!this.enabled) return null
    try {
      if (!this.audioContext) {
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext
        if (AudioCtx) {
          this.audioContext = new AudioCtx()
        }
      }
      return this.audioContext
    } catch (e) {
      return null
    }
  }

  private playTone(frequency: number, duration: number, type: OscillatorType = 'sine', volume: number = 0.3) {
    const ctx = this.getContext()
    if (!ctx) return
    
    try {
      const oscillator = ctx.createOscillator()
      const gainNode = ctx.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(ctx.destination)
      
      oscillator.type = type
      oscillator.frequency.value = frequency
      
      gainNode.gain.setValueAtTime(volume, ctx.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration)
      
      oscillator.start(ctx.currentTime)
      oscillator.stop(ctx.currentTime + duration)
    } catch (e) {
      // 忽略音频错误
    }
  }

  playSwapSound() {
    this.playTone(440, 0.1, 'sine', 0.2)
  }

  playMatchSound(matchCount: number) {
    const baseFreq = 523 + (matchCount - 3) * 50
    this.playTone(baseFreq, 0.15, 'sine', 0.25)
    setTimeout(() => {
      this.playTone(baseFreq * 1.25, 0.1, 'sine', 0.2)
    }, 50)
  }

  playDropSound() {
    this.playTone(330, 0.08, 'triangle', 0.15)
  }

  playSuccessSound() {
    const notes = [523, 659, 784, 1047]
    notes.forEach((freq, i) => {
      setTimeout(() => {
        this.playTone(freq, 0.2, 'sine', 0.25)
      }, i * 100)
    })
  }

  playFailSound() {
    const notes = [392, 349, 311, 262]
    notes.forEach((freq, i) => {
      setTimeout(() => {
        this.playTone(freq, 0.2, 'sine', 0.2)
      }, i * 120)
    })
  }

  playLevelUpSound() {
    const notes = [523, 659, 784, 880, 1047]
    notes.forEach((freq, i) => {
      setTimeout(() => {
        this.playTone(freq, 0.15, 'sine', 0.3)
      }, i * 80)
    })
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
  }
}

export const audioManager = new AudioManager()

let audioContext: AudioContext | null = null

/** A tiny wooden tick, synthesised so the app ships with no audio assets. */
export function playCheckSound(enabled: boolean): void {
  if (!enabled) return
  try {
    audioContext ??= new AudioContext()
    const context = audioContext
    if (context.state === 'suspended') void context.resume()
    const now = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(520, now)
    oscillator.frequency.exponentialRampToValueAtTime(320, now + 0.09)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + 0.14)
  } catch {
    // Audio is a small flourish; never let it break completion.
  }
}

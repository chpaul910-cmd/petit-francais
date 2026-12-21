let currentAudio: HTMLAudioElement | null = null
let playGeneration = 0
let settleCurrent: (() => void) | null = null

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL
  const clean = path.replace(/^\//, '')
  return `${base}${clean}`
}

export function audioUrl(filename: string): string {
  return assetUrl(`audio/${filename}`)
}

function finishCurrentWait(): void {
  if (settleCurrent) {
    const settle = settleCurrent
    settleCurrent = null
    settle()
  }
}

function stopCurrent(): void {
  playGeneration += 1
  finishCurrentWait()
  if (currentAudio) {
    currentAudio.onended = null
    currentAudio.onerror = null
    currentAudio.pause()
    currentAudio.removeAttribute('src')
    currentAudio.load()
    currentAudio = null
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
}

function speakFallback(text: string, slow: boolean, generation: number): Promise<void> {
  return new Promise((resolve) => {
    if (!window.speechSynthesis || generation !== playGeneration) {
      resolve()
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'fr-FR'
    utterance.rate = slow ? 0.7 : 1
    const voices = window.speechSynthesis.getVoices()
    const french = voices.find((voice) => voice.lang.toLowerCase().startsWith('fr'))
    if (french) utterance.voice = french
    utterance.onend = () => resolve()
    utterance.onerror = () => resolve()
    settleCurrent = resolve
    window.speechSynthesis.speak(utterance)
  })
}

export async function playFrench(options: {
  text: string
  file: string
  slow?: boolean
}): Promise<void> {
  const slow = Boolean(options.slow)
  stopCurrent()
  const generation = playGeneration

  const audio = new Audio(audioUrl(options.file))
  audio.preload = 'auto'
  audio.playbackRate = slow ? 0.7 : 1
  currentAudio = audio

  try {
    await audio.play()
    if (generation !== playGeneration) return
    await new Promise<void>((resolve, reject) => {
      settleCurrent = resolve
      audio.onended = () => {
        settleCurrent = null
        resolve()
      }
      audio.onerror = () => {
        settleCurrent = null
        if (generation !== playGeneration) resolve()
        else reject(new Error('audio playback failed'))
      }
    })
  } catch (error) {
    if (generation !== playGeneration) return
    if (error instanceof DOMException && error.name === 'AbortError') return
    currentAudio = null
    await speakFallback(options.text, slow, generation)
  }
}

export function stopFrench(): void {
  stopCurrent()
}

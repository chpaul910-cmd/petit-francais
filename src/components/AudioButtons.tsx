import { useState } from 'react'
import { playFrench } from '../lib/audio'

type Props = {
  text: string
  file: string
}

export function AudioButtons({ text, file }: Props) {
  const [busy, setBusy] = useState<'normal' | 'slow' | null>(null)

  async function play(slow: boolean) {
    setBusy(slow ? 'slow' : 'normal')
    try {
      await playFrench({ text, file, slow })
    } catch {
      // Fallback already attempted inside playFrench.
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="audio-row">
      <button className="audio-btn" type="button" onClick={() => play(false)} disabled={busy !== null}>
        {busy === 'normal' ? '播放中…' : '▶ 正常速度'}
      </button>
      <button
        className="audio-btn slow"
        type="button"
        onClick={() => play(true)}
        disabled={busy !== null}
      >
        {busy === 'slow' ? '慢速播放中…' : '🐢 0.7x 慢速'}
      </button>
    </div>
  )
}

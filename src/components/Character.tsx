import { useEffect, useRef, useState } from 'react'

export type CharacterMode = 'idle' | 'speaking' | 'thinking'

type CharacterProps = {
  frames: {
    idle: string
    speaking: string[] // should be [open, open+smile]
    thinking: string
  }
  mode: CharacterMode
  fps?: number
  alt?: string
  onClick?: () => void
}

export default function Character({ frames, mode, fps = 8, alt, onClick }: CharacterProps) {
  const [frameIdx, setFrameIdx] = useState(0)
  const intervalRef = useRef<number | null>(null)

  useEffect(() => {
    if (mode === 'speaking' && frames.speaking.length > 0) {
      const intervalMs = Math.max(50, Math.floor(1000 / fps))
      intervalRef.current = window.setInterval(() => {
        setFrameIdx(prev => (prev + 1) % frames.speaking.length)
      }, intervalMs)
      return () => {
        if (intervalRef.current) window.clearInterval(intervalRef.current)
        intervalRef.current = null
        setFrameIdx(0)
      }
    } else {
      if (intervalRef.current) window.clearInterval(intervalRef.current)
      intervalRef.current = null
      setFrameIdx(0)
    }
  }, [mode, frames.speaking, fps])

  let src = frames.idle
  if (mode === 'speaking' && frames.speaking.length > 0) src = frames.speaking[frameIdx]
  if (mode === 'thinking') src = frames.thinking

  return (
    <img
      src={src}
      alt={alt || 'Assistant character'}
      onClick={onClick}
      style={{ maxWidth: '80%', maxHeight: '80%', objectFit: 'contain', cursor: onClick ? 'pointer' as const : 'default' }}
    />
  )
}



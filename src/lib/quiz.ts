import { words } from '../data/course'
import type { Word } from '../types'

export type QuizQuestion = {
  id: string
  prompt: string
  audioFile: string
  speakText: string
  answer: string
  choices: string[]
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function playable(list: Word[]): Word[] {
  return list.filter((word) => word.audio && word.speak && !word.birthday)
}

export function buildListeningQuiz(pool: Word[], count = 5): QuizQuestion[] {
  const source = playable(pool.length >= 4 ? pool : words)
  const answers = shuffle(source).slice(0, Math.min(count, source.length))
  return answers.map((word) => {
    const distractors = shuffle(
      playable(words)
        .filter((item) => item.id !== word.id && item.zh !== word.zh)
        .map((item) => item.zh),
    ).slice(0, 3)
    return {
      id: `${word.id}-listen`,
      prompt: '聽音選意思',
      audioFile: word.audio,
      speakText: word.speak,
      answer: word.zh,
      choices: shuffle([word.zh, ...distractors]),
    }
  })
}

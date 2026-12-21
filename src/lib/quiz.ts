import { getAllPhrases, getLesson } from '../data/lessons'
import type { Phrase } from '../types'

export type QuizKind = 'listen' | 'meaning' | 'french'

export type QuizQuestion = {
  id: string
  kind: QuizKind
  prompt: string
  promptZh?: string
  audioFile?: string
  speakText?: string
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

function pickDistractors(correct: Phrase, field: 'zh' | 'french', count: number): string[] {
  const pool = getAllPhrases()
    .filter((phrase) => phrase.id !== correct.id)
    .map((phrase) => phrase[field])
  const unique = [...new Set(pool.filter((value) => value !== correct[field]))]
  return shuffle(unique).slice(0, count)
}

export function buildLessonQuiz(day: number): QuizQuestion[] {
  const lesson = getLesson(day)
  if (!lesson) return []
  const phrases = shuffle(lesson.phrases)
  const first = phrases[0]
  const second = phrases[1] ?? phrases[0]
  const third = phrases[2] ?? phrases[0]

  const listenChoices = shuffle([first.zh, ...pickDistractors(first, 'zh', 3)])
  const meaningChoices = shuffle([second.zh, ...pickDistractors(second, 'zh', 3)])
  const frenchChoices = shuffle([third.french, ...pickDistractors(third, 'french', 3)])

  return [
    {
      id: `${first.id}-listen`,
      kind: 'listen',
      prompt: '聽一聽，選出正確的中文意思',
      audioFile: first.audio,
      speakText: first.french,
      answer: first.zh,
      choices: listenChoices,
    },
    {
      id: `${second.id}-meaning`,
      kind: 'meaning',
      prompt: '這句法文是什麼意思？',
      promptZh: second.french,
      answer: second.zh,
      choices: meaningChoices,
    },
    {
      id: `${third.id}-french`,
      kind: 'french',
      prompt: '哪一句是這個意思？',
      promptZh: third.zh,
      answer: third.french,
      choices: frenchChoices,
    },
  ]
}

export function buildListeningQuiz(phrases: Phrase[], count = 5): QuizQuestion[] {
  return shuffle(phrases)
    .slice(0, Math.min(count, phrases.length))
    .map((phrase) => ({
      id: `${phrase.id}-review-listen`,
      kind: 'listen' as const,
      prompt: '聽音選意思',
      audioFile: phrase.audio,
      speakText: phrase.french,
      answer: phrase.zh,
      choices: shuffle([phrase.zh, ...pickDistractors(phrase, 'zh', 3)]),
    }))
}

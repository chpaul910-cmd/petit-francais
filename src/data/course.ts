import expressionsJson from './expressions.json'
import lessonsJson from './lessons.json'
import vocabularyJson from './vocabulary.json'
import type { Expression, Lesson, Word } from '../types'

const vocabulary = vocabularyJson as { words: Word[]; extras: Word[] }

export const words: Word[] = [...vocabulary.words, ...vocabulary.extras]
export const lessons = lessonsJson as Lesson[]
export const expressions = expressionsJson as Expression[]
export const TOTAL_LESSONS = lessons.length

const wordsById = new Map(words.map((word) => [word.id, word]))

export function getWord(id: string): Word | undefined {
  return wordsById.get(id)
}

export function getLesson(day: number): Lesson | undefined {
  return lessons.find((lesson) => lesson.day === day)
}

export function getLessonWords(lesson: Lesson): Word[] {
  return lesson.wordIds.map((id) => getWord(id)).filter((word): word is Word => Boolean(word))
}

export function getReviewWords(lesson: Lesson): Word[] {
  return lesson.reviewIds.map((id) => getWord(id)).filter((word): word is Word => Boolean(word))
}

export function wordsByCategory(): { cat: string; words: Word[] }[] {
  const groups = new Map<string, Word[]>()
  for (const word of vocabulary.words) {
    const list = groups.get(word.cat) ?? []
    list.push(word)
    groups.set(word.cat, list)
  }
  if (vocabulary.extras.length > 0) {
    const greetings = groups.get('打招呼') ?? []
    groups.set('打招呼', [...greetings, ...vocabulary.extras])
  }
  return [...groups.entries()].map(([cat, items]) => ({ cat, words: items }))
}

export function learnedWords(ids: string[]): Word[] {
  const set = new Set(ids)
  const learned = words.filter((word) => set.has(word.id) && !word.birthday)
  return learned
}

export const VALID_WORD_IDS = new Set(words.map((word) => word.id))

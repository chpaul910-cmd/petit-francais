export type Word = {
  id: string
  no: number
  cat: string
  zh: string
  french: string
  ipa: string
  phonetic: string
  note: string
  speak: string
  audio: string
  birthday: boolean
}

export type ModelSentence = {
  french: string
  zh: string
  ipa: string
  phonetic: string
  speak: string
  audio: string
}

export type Lesson = {
  day: number
  title: string
  intro: string
  reviewDay: boolean
  birthday: boolean
  wordIds: string[]
  reviewIds: string[]
  task: string
  model: ModelSentence
}

export type Expression = {
  id: string
  kind: string
  zh: string
  pattern: string
  example: string
  exampleZh: string
  speak: string
  audio: string
}

export type LessonRecord = {
  completedAt: string
  times: number
}

export type ProgressState = {
  version: 2
  totalSessions: number
  completedLessons: Record<string, LessonRecord>
  streak: number
  lastStudyDate: string | null
  learnedWordIds: string[]
  migratedFromV1: boolean
}

export type TabId = 'today' | 'lessons' | 'words' | 'review' | 'me'

export type ReviewMode = 'cards' | 'listen' | 'vocab'

export type WordListMode = 'vocab' | 'expr'

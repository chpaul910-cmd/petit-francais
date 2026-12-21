export type Phrase = {
  id: string
  french: string
  zh: string
  ipa: string
  phonetic: string
  tip: string
  audio: string
}

export type Lesson = {
  day: number
  title: string
  subtitle: string
  intro: string
  phrases: Phrase[]
}

export type LessonRecord = {
  completedAt: string
  times: number
}

export type ProgressState = {
  version: 1
  totalSessions: number
  completedLessons: Record<string, LessonRecord>
  streak: number
  lastStudyDate: string | null
  learnedPhraseIds: string[]
}

export type TabId = 'today' | 'lessons' | 'review' | 'me'

export type ReviewMode = 'cards' | 'listen' | 'vocab'

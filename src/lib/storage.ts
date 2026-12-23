import { TOTAL_LESSONS, VALID_WORD_IDS } from '../data/course'
import type { ProgressState } from '../types'

const STORAGE_KEY = 'petit-francais-progress-v2'
const LEGACY_KEY = 'petit-francais-progress-v1'

export const emptyProgress = (): ProgressState => ({
  version: 2,
  totalSessions: 0,
  completedLessons: {},
  streak: 0,
  lastStudyDate: null,
  learnedWordIds: [],
  migratedFromV1: false,
})

export function todayStamp(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDay(stamp: string): Date {
  const [year, month, day] = stamp.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function daysBetween(from: string, to: string): number {
  const ms = parseDay(to).getTime() - parseDay(from).getTime()
  return Math.round(ms / 86_400_000)
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function loadProgress(): ProgressState {
  const current = readJson(STORAGE_KEY)
  if (current) return normalizeProgress(current)

  const legacy = readJson(LEGACY_KEY)
  if (legacy && typeof legacy === 'object') {
    const old = legacy as {
      totalSessions?: unknown
      streak?: unknown
      lastStudyDate?: unknown
    }
    return normalizeProgress({
      version: 2,
      totalSessions: typeof old.totalSessions === 'number' ? old.totalSessions : 0,
      streak: typeof old.streak === 'number' ? old.streak : 0,
      lastStudyDate: typeof old.lastStudyDate === 'string' ? old.lastStudyDate : null,
      completedLessons: {},
      learnedWordIds: [],
      migratedFromV1: true,
    })
  }

  return emptyProgress()
}

export function saveProgress(progress: ProgressState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
}

export function normalizeProgress(input: unknown): ProgressState {
  const base = emptyProgress()
  if (!input || typeof input !== 'object') return base
  const data = input as Partial<ProgressState> & {
    learnedPhraseIds?: unknown
    completedLessons?: unknown
  }

  const completedLessons: ProgressState['completedLessons'] = {}
  if (data.completedLessons && typeof data.completedLessons === 'object') {
    for (const [key, value] of Object.entries(data.completedLessons as Record<string, unknown>)) {
      const day = Number(key)
      if (!Number.isInteger(day) || day < 1 || day > TOTAL_LESSONS) continue
      if (!value || typeof value !== 'object') continue
      const record = value as { completedAt?: unknown; times?: unknown }
      if (typeof record.completedAt !== 'string') continue
      completedLessons[String(day)] = {
        completedAt: record.completedAt,
        times: typeof record.times === 'number' && record.times > 0 ? record.times : 1,
      }
    }
  }

  const learnedSource = Array.isArray(data.learnedWordIds)
    ? data.learnedWordIds
    : Array.isArray(data.learnedPhraseIds)
      ? data.learnedPhraseIds
      : []

  return {
    version: 2,
    totalSessions:
      typeof data.totalSessions === 'number' && data.totalSessions >= 0
        ? Math.floor(data.totalSessions)
        : 0,
    completedLessons,
    streak: typeof data.streak === 'number' && data.streak >= 0 ? Math.floor(data.streak) : 0,
    lastStudyDate: typeof data.lastStudyDate === 'string' ? data.lastStudyDate : null,
    learnedWordIds: learnedSource.filter(
      (id): id is string => typeof id === 'string' && VALID_WORD_IDS.has(id),
    ),
    migratedFromV1: Boolean(data.migratedFromV1),
  }
}

export function uniqueCompletedCount(progress: ProgressState): number {
  return Object.keys(progress.completedLessons).filter((key) => {
    const day = Number(key)
    return Number.isInteger(day) && day >= 1 && day <= TOTAL_LESSONS
  }).length
}

export function isLessonComplete(progress: ProgressState, day: number): boolean {
  return Boolean(progress.completedLessons[String(day)])
}

export function nextLessonDay(progress: ProgressState, total: number): number {
  for (let day = 1; day <= total; day += 1) {
    if (!isLessonComplete(progress, day)) return day
  }
  return total
}

export function applyLessonCompletion(
  progress: ProgressState,
  day: number,
  wordIds: string[],
  now = new Date(),
): { progress: ProgressState; returningAfterGap: boolean } {
  const today = todayStamp(now)
  const key = String(day)
  const previous = progress.completedLessons[key]
  const learned = new Set(progress.learnedWordIds)
  wordIds.forEach((id) => {
    if (VALID_WORD_IDS.has(id)) learned.add(id)
  })

  let streak = progress.streak
  let returningAfterGap = false

  if (!progress.lastStudyDate) {
    streak = 1
  } else {
    const gap = daysBetween(progress.lastStudyDate, today)
    if (gap === 0) {
      streak = Math.max(progress.streak, 1)
    } else if (gap === 1) {
      streak = progress.streak + 1
    } else {
      returningAfterGap = gap > 1
      streak = 1
    }
  }

  return {
    returningAfterGap,
    progress: {
      ...progress,
      totalSessions: progress.totalSessions + 1,
      completedLessons: {
        ...progress.completedLessons,
        [key]: {
          completedAt: now.toISOString(),
          times: (previous?.times ?? 0) + 1,
        },
      },
      streak,
      lastStudyDate: today,
      learnedWordIds: [...learned],
      migratedFromV1: progress.migratedFromV1,
    },
  }
}

export function exportProgress(progress: ProgressState): string {
  return JSON.stringify(
    {
      app: 'petit-francais',
      course: 'akiyama-42',
      exportedAt: new Date().toISOString(),
      progress,
    },
    null,
    2,
  )
}

export function importProgress(raw: string): ProgressState {
  const parsed = JSON.parse(raw) as { progress?: unknown }
  if (parsed && typeof parsed === 'object' && 'progress' in parsed) {
    return normalizeProgress(parsed.progress)
  }
  return normalizeProgress(parsed)
}

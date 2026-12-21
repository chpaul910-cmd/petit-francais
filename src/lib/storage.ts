import type { ProgressState } from '../types'

const STORAGE_KEY = 'petit-francais-progress-v1'

export const emptyProgress = (): ProgressState => ({
  version: 1,
  totalSessions: 0,
  completedLessons: {},
  streak: 0,
  lastStudyDate: null,
  learnedPhraseIds: [],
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

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyProgress()
    const parsed = JSON.parse(raw) as Partial<ProgressState>
    return normalizeProgress(parsed)
  } catch {
    return emptyProgress()
  }
}

export function saveProgress(progress: ProgressState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
}

export function normalizeProgress(input: Partial<ProgressState> | null | undefined): ProgressState {
  const base = emptyProgress()
  if (!input || typeof input !== 'object') return base

  const completedLessons: ProgressState['completedLessons'] = {}
  if (input.completedLessons && typeof input.completedLessons === 'object') {
    for (const [key, value] of Object.entries(input.completedLessons)) {
      if (!value || typeof value !== 'object') continue
      const record = value as { completedAt?: unknown; times?: unknown }
      if (typeof record.completedAt !== 'string') continue
      completedLessons[key] = {
        completedAt: record.completedAt,
        times: typeof record.times === 'number' && record.times > 0 ? record.times : 1,
      }
    }
  }

  return {
    version: 1,
    totalSessions:
      typeof input.totalSessions === 'number' && input.totalSessions >= 0
        ? Math.floor(input.totalSessions)
        : 0,
    completedLessons,
    streak: typeof input.streak === 'number' && input.streak >= 0 ? Math.floor(input.streak) : 0,
    lastStudyDate: typeof input.lastStudyDate === 'string' ? input.lastStudyDate : null,
    learnedPhraseIds: Array.isArray(input.learnedPhraseIds)
      ? input.learnedPhraseIds.filter((id): id is string => typeof id === 'string')
      : [],
  }
}

export function uniqueCompletedCount(progress: ProgressState): number {
  return Object.keys(progress.completedLessons).length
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
  phraseIds: string[],
  now = new Date(),
): { progress: ProgressState; returningAfterGap: boolean } {
  const today = todayStamp(now)
  const key = String(day)
  const previous = progress.completedLessons[key]
  const learned = new Set(progress.learnedPhraseIds)
  phraseIds.forEach((id) => learned.add(id))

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
      learnedPhraseIds: [...learned],
    },
  }
}

export function exportProgress(progress: ProgressState): string {
  return JSON.stringify(
    {
      app: 'petit-francais',
      exportedAt: new Date().toISOString(),
      progress,
    },
    null,
    2,
  )
}

export function importProgress(raw: string): ProgressState {
  const parsed = JSON.parse(raw) as { progress?: Partial<ProgressState> } & Partial<ProgressState>
  if (parsed.progress) return normalizeProgress(parsed.progress)
  return normalizeProgress(parsed)
}

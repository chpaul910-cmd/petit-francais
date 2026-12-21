import { useEffect, useMemo, useState } from 'react'
import { AudioButtons } from './components/AudioButtons'
import { TOTAL_LESSONS, getAllPhrases, getLesson, lessons } from './data/lessons'
import { playFrench, stopFrench } from './lib/audio'
import { buildLessonQuiz, buildListeningQuiz, type QuizQuestion } from './lib/quiz'
import {
  applyLessonCompletion,
  daysBetween,
  exportProgress,
  importProgress,
  isLessonComplete,
  loadProgress,
  nextLessonDay,
  saveProgress,
  todayStamp,
  uniqueCompletedCount,
} from './lib/storage'
import type { ProgressState, ReviewMode, TabId } from './types'

type Screen =
  | { name: 'tabs' }
  | { name: 'lesson'; day: number }
  | { name: 'quiz'; day: number }

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 11) return '早安，今天也來一小句法文吧。'
  if (hour < 18) return '午安，花兩分鐘，給自己一杯小小的法文。'
  return '晚安，慢慢聽、輕輕念，今天這樣就很好。'
}

function encouragement(day: number, score: number, returningAfterGap: boolean): string {
  if (returningAfterGap) {
    return '歡迎回來。停了一陣子也完全沒關係，我們從這一句重新開始就好。'
  }
  if (day === 30) {
    return '三十天的小課走完了。你已經能用溫柔的法文打招呼、點餐、問路。這很了不起。'
  }
  if (score === 3) {
    return '三題都抓住了，真穩。小小的成功也值得被好好慶祝。'
  }
  return '完成比完美更重要。你今天有開口、有聽、有練習，這就夠了。'
}

export default function App() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress())
  const [tab, setTab] = useState<TabId>('today')
  const [screen, setScreen] = useState<Screen>({ name: 'tabs' })
  const [reviewMode, setReviewMode] = useState<ReviewMode>('cards')
  const [celebration, setCelebration] = useState<{
    day: number
    score: number
    returningAfterGap: boolean
  } | null>(null)

  useEffect(() => {
    saveProgress(progress)
  }, [progress])

  useEffect(() => {
    stopFrench()
  }, [screen, tab])

  const completed = uniqueCompletedCount(progress)
  const nextDay = nextLessonDay(progress, TOTAL_LESSONS)
  const nextLesson = getLesson(nextDay)!
  const learnedPhrases = useMemo(() => {
    const ids = new Set(progress.learnedPhraseIds)
    const learned = getAllPhrases().filter((phrase) => ids.has(phrase.id))
    return learned.length > 0 ? learned : getLesson(1)!.phrases.map((phrase) => ({
      ...phrase,
      day: 1,
      lessonTitle: '基本打招呼',
    }))
  }, [progress.learnedPhraseIds])

  const missedDays =
    progress.lastStudyDate && progress.lastStudyDate !== todayStamp()
      ? daysBetween(progress.lastStudyDate, todayStamp())
      : 0

  function openLesson(day: number) {
    setScreen({ name: 'lesson', day })
  }

  function completeLesson(day: number, score: number) {
    const lesson = getLesson(day)
    if (!lesson) return
    const result = applyLessonCompletion(
      progress,
      day,
      lesson.phrases.map((phrase) => phrase.id),
    )
    setProgress(result.progress)
    setCelebration({ day, score, returningAfterGap: result.returningAfterGap })
    setScreen({ name: 'tabs' })
    setTab('today')
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand-kicker">Petit Français</p>
          <h1 className="brand-title">
            每日法文小課
            <span className="brand-fr">un petit café, une petite phrase</span>
          </h1>
        </div>
        <div className="stamp">連續 {progress.streak} 天</div>
      </header>

      {screen.name === 'tabs' && tab === 'today' && (
        <TodayView
          progress={progress}
          completed={completed}
          nextLessonTitle={nextLesson.title}
          nextDay={nextDay}
          missedDays={missedDays}
          onStart={() => openLesson(nextDay)}
        />
      )}

      {screen.name === 'tabs' && tab === 'lessons' && (
        <LessonsView progress={progress} onOpen={openLesson} />
      )}

      {screen.name === 'tabs' && tab === 'review' && (
        <ReviewView
          mode={reviewMode}
          onMode={setReviewMode}
          phrases={learnedPhrases}
          hasLearned={progress.learnedPhraseIds.length > 0}
        />
      )}

      {screen.name === 'tabs' && tab === 'me' && (
        <MeView progress={progress} completed={completed} onImport={setProgress} />
      )}

      {screen.name === 'lesson' && (
        <LessonView
          day={screen.day}
          onBack={() => setScreen({ name: 'tabs' })}
          onStartQuiz={() => setScreen({ name: 'quiz', day: screen.day })}
        />
      )}

      {screen.name === 'quiz' && (
        <QuizView
          day={screen.day}
          onBack={() => setScreen({ name: 'lesson', day: screen.day })}
          onFinish={(score) => completeLesson(screen.day, score)}
        />
      )}

      {screen.name === 'tabs' && (
        <nav className="nav" aria-label="主要分頁">
          {(
            [
              ['today', '☕', '今日'],
              ['lessons', '📖', '課程'],
              ['review', '🃏', '複習'],
              ['me', '🌿', '我的'],
            ] as const
          ).map(([id, icon, label]) => (
            <button
              key={id}
              className={tab === id ? 'active' : ''}
              type="button"
              onClick={() => setTab(id)}
            >
              <span className="icon">{icon}</span>
              {label}
            </button>
          ))}
        </nav>
      )}

      {celebration && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <p className="brand-kicker">Petite victoire</p>
            <h2>第 {celebration.day} 課完成了</h2>
            <p>{encouragement(celebration.day, celebration.score, celebration.returningAfterGap)}</p>
            <p className="muted">
              已完成 {uniqueCompletedCount(progress)} / {TOTAL_LESSONS} 課 · 累計{' '}
              {progress.totalSessions} 次練習
            </p>
            <button className="btn btn-block" type="button" onClick={() => setCelebration(null)}>
              收下這份鼓勵
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function TodayView({
  progress,
  completed,
  nextLessonTitle,
  nextDay,
  missedDays,
  onStart,
}: {
  progress: ProgressState
  completed: number
  nextLessonTitle: string
  nextDay: number
  missedDays: number
  onStart: () => void
}) {
  return (
    <div className="stack">
      <section className="card hero">
        <h2>{greeting()}</h2>
        <p>每天 2–3 分鐘。聽一句、念一句，就已經在往 A1 靠近。</p>
        <div className="stats-row">
          <div className="stat">
            <strong>{progress.totalSessions}</strong>
            <span>已完成幾次課程</span>
          </div>
          <div className="stat">
            <strong>
              {completed} / {TOTAL_LESSONS}
            </strong>
            <span>已完成課程</span>
          </div>
          <div className="stat">
            <strong>{progress.streak}</strong>
            <span>連續打卡天數</span>
          </div>
        </div>
        <button className="btn btn-gold btn-block" type="button" onClick={onStart}>
          {completed >= TOTAL_LESSONS ? '再練一次第 30 課' : `開始第 ${nextDay} 課 · ${nextLessonTitle}`}
        </button>
        {missedDays > 1 && (
          <p className="welcome-note">
            有幾天沒見面也沒關係。法文還在這裡，我們輕輕接著練就好。
          </p>
        )}
      </section>
      <section className="card">
        <h2 className="section-title">今天的小提醒</h2>
        <p className="muted">
          先按「正常速度」聽一次，再按「0.7x 慢速」跟著念。嘴巴覺得奇怪也沒關係，那是新聲音正在安家。
        </p>
      </section>
    </div>
  )
}

function LessonsView({
  progress,
  onOpen,
}: {
  progress: ProgressState
  onOpen: (day: number) => void
}) {
  return (
    <div className="stack">
      <h2 className="section-title">30 天微課程</h2>
      <div className="progress-bar" aria-hidden="true">
        <span style={{ width: `${(uniqueCompletedCount(progress) / TOTAL_LESSONS) * 100}%` }} />
      </div>
      <div className="lesson-grid">
        {lessons.map((lesson) => {
          const done = isLessonComplete(progress, lesson.day)
          return (
            <button
              key={lesson.day}
              className={`lesson-item${done ? ' done' : ''}`}
              type="button"
              onClick={() => onOpen(lesson.day)}
            >
              <span className="day-badge">{done ? '✓' : lesson.day}</span>
              <span>
                <h3>
                  Day {lesson.day}　{lesson.title}
                </h3>
                <p>{lesson.subtitle}</p>
              </span>
              <span className="muted">{done ? '已完成' : '2–3 分'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function LessonView({
  day,
  onBack,
  onStartQuiz,
}: {
  day: number
  onBack: () => void
  onStartQuiz: () => void
}) {
  const lesson = getLesson(day)
  if (!lesson) return null

  return (
    <div>
      <button className="back-link" type="button" onClick={onBack}>
        ← 返回
      </button>
      <section className="card" style={{ marginBottom: 12 }}>
        <p className="brand-kicker">Day {lesson.day}</p>
        <h2 className="section-title">{lesson.title}</h2>
        <p className="muted">{lesson.intro}</p>
      </section>
      {lesson.phrases.map((phrase) => (
        <article className="card phrase-card" key={phrase.id}>
          <p className="french">{phrase.french}</p>
          <p>
            <strong>{phrase.zh}</strong>
          </p>
          <p className="ipa">{phrase.ipa}</p>
          <p className="phonetic">慢讀提示：{phrase.phonetic}</p>
          <p className="tip">{phrase.tip}</p>
          <AudioButtons text={phrase.french} file={phrase.audio} />
        </article>
      ))}
      <button className="btn btn-block" type="button" onClick={onStartQuiz}>
        來做 3 題小測驗
      </button>
    </div>
  )
}

function QuizView({
  day,
  onBack,
  onFinish,
}: {
  day: number
  onBack: () => void
  onFinish: (score: number) => void
}) {
  const questions = useMemo(() => buildLessonQuiz(day), [day])
  return (
    <QuizRunner
      title={`第 ${day} 課小測驗`}
      questions={questions}
      onBack={onBack}
      onFinish={onFinish}
      finishLabel="完成這堂課"
    />
  )
}

function QuizRunner({
  title,
  questions,
  onBack,
  onFinish,
  finishLabel,
}: {
  title: string
  questions: QuizQuestion[]
  onBack: () => void
  onFinish: (score: number) => void
  finishLabel: string
}) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const question = questions[index]

  useEffect(() => {
    if (question?.kind === 'listen' && question.speakText && question.audioFile) {
      void playFrench({ text: question.speakText, file: question.audioFile })
    }
  }, [question])

  if (!question) return null

  function choose(choice: string) {
    if (picked) return
    setPicked(choice)
    if (choice === question.answer) setScore((value) => value + 1)
  }

  function next() {
    if (index + 1 >= questions.length) {
      onFinish(score)
      return
    }
    setIndex((value) => value + 1)
    setPicked(null)
  }

  return (
    <div>
      <button className="back-link" type="button" onClick={onBack}>
        ← 返回
      </button>
      <section className="card">
        <p className="brand-kicker">
          {title} · {index + 1} / {questions.length}
        </p>
        <h2 className="section-title">{question.prompt}</h2>
        {question.promptZh && <p className="french">{question.promptZh}</p>}
        {question.kind === 'listen' && question.speakText && question.audioFile && (
          <AudioButtons text={question.speakText} file={question.audioFile} />
        )}
        {question.choices.map((choice) => {
          let state = ''
          if (picked) {
            if (choice === question.answer) state = 'correct'
            else if (choice === picked) state = 'wrong'
          }
          return (
            <button
              key={choice}
              className={`quiz-choice ${state}`}
              type="button"
              onClick={() => choose(choice)}
            >
              {choice}
            </button>
          )
        })}
        {picked && (
          <p className="welcome-note">
            {picked === question.answer ? '答對了，耳朵和眼睛都有跟上。' : `沒關係，正確答案是：${question.answer}`}
          </p>
        )}
        {picked && (
          <button className="btn btn-block" type="button" onClick={next} style={{ marginTop: 12 }}>
            {index + 1 >= questions.length ? finishLabel : '下一題'}
          </button>
        )}
      </section>
    </div>
  )
}

function ReviewView({
  mode,
  onMode,
  phrases,
  hasLearned,
}: {
  mode: ReviewMode
  onMode: (mode: ReviewMode) => void
  phrases: ReturnType<typeof getAllPhrases>
  hasLearned: boolean
}) {
  const [cardIndex, setCardIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [listenQuestions, setListenQuestions] = useState<QuizQuestion[] | null>(null)
  const phrase = phrases[cardIndex % phrases.length]

  return (
    <div className="stack">
      <h2 className="section-title">複習小角落</h2>
      {!hasLearned && (
        <p className="welcome-note">先完成第 1 課，這裡就會出現你的單字卡。現在可以先用 Day 1 暖身。</p>
      )}
      <div className="tabs">
        <button className={mode === 'cards' ? 'active' : ''} type="button" onClick={() => onMode('cards')}>
          單字卡
        </button>
        <button
          className={mode === 'listen' ? 'active' : ''}
          type="button"
          onClick={() => onMode('listen')}
        >
          聽力小測
        </button>
        <button className={mode === 'vocab' ? 'active' : ''} type="button" onClick={() => onMode('vocab')}>
          已學詞彙
        </button>
      </div>

      {mode === 'cards' && phrase && (
        <section className="card flashcard">
          <p className="brand-kicker">
            {cardIndex + 1} / {phrases.length}
          </p>
          {!flipped ? (
            <>
              <p className="french">{phrase.french}</p>
              <p className="ipa">{phrase.ipa}</p>
            </>
          ) : (
            <>
              <p>
                <strong>{phrase.zh}</strong>
              </p>
              <p className="phonetic">{phrase.phonetic}</p>
            </>
          )}
          <AudioButtons text={phrase.french} file={phrase.audio} />
          <div className="btn-row">
            <button className="btn btn-ghost" type="button" onClick={() => setFlipped((value) => !value)}>
              {flipped ? '看回法文' : '翻到中文'}
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                setFlipped(false)
                setCardIndex((value) => (value + 1) % phrases.length)
              }}
            >
              下一張
            </button>
          </div>
        </section>
      )}

      {mode === 'listen' && !listenQuestions && (
        <section className="card">
          <p>用耳朵複習已學句子。答錯也沒關係，聽見過就是進步。</p>
          <button
            className="btn btn-block"
            type="button"
            onClick={() => setListenQuestions(buildListeningQuiz(phrases, 5))}
          >
            開始聽力小測
          </button>
        </section>
      )}

      {mode === 'listen' && listenQuestions && (
        <QuizRunner
          title="聽力小測"
          questions={listenQuestions}
          onBack={() => setListenQuestions(null)}
          onFinish={() => setListenQuestions(null)}
          finishLabel="結束複習"
        />
      )}

      {mode === 'vocab' && (
        <div className="vocab-list">
          {phrases.map((item) => (
            <article className="card vocab-item" key={item.id}>
              <p className="french" style={{ fontSize: '1.35rem' }}>
                {item.french}
              </p>
              <p>{item.zh}</p>
              <p className="ipa">{item.ipa}</p>
              <AudioButtons text={item.french} file={item.audio} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function MeView({
  progress,
  completed,
  onImport,
}: {
  progress: ProgressState
  completed: number
  onImport: (progress: ProgressState) => void
}) {
  const [message, setMessage] = useState('')

  function downloadBackup() {
    const blob = new Blob([exportProgress(progress)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `petit-francais-progress-${todayStamp()}.json`
    link.click()
    URL.revokeObjectURL(url)
    setMessage('進度已匯出。可以把檔案傳到另一台裝置再匯入。')
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    try {
      const text = await file.text()
      onImport(importProgress(text))
      setMessage('進度已匯入，歡迎在這台裝置繼續慢慢學。')
    } catch {
      setMessage('這個檔案讀不太起來。請確認是先前匯出的 JSON 備份。')
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <h2 className="section-title">我的學習足跡</h2>
        <div className="stats-row">
          <div className="stat">
            <strong>{progress.totalSessions}</strong>
            <span>已完成幾次課程</span>
          </div>
          <div className="stat">
            <strong>
              {completed} / {TOTAL_LESSONS}
            </strong>
            <span>已完成課程</span>
          </div>
          <div className="stat">
            <strong>{progress.streak}</strong>
            <span>連續打卡天數</span>
          </div>
        </div>
        <p className="muted">
          進度存在這台裝置的瀏覽器裡。換手機或電腦前，記得先匯出備份。
        </p>
      </section>
      <section className="card stack">
        <h2 className="section-title">備份與轉移</h2>
        <button className="btn btn-block" type="button" onClick={downloadBackup}>
          匯出 JSON 進度
        </button>
        <label>
          匯入 JSON 進度
          <input
            className="file-input"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
        </label>
        {message && <p className="welcome-note">{message}</p>}
      </section>
    </div>
  )
}

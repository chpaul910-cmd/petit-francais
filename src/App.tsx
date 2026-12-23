import { useEffect, useMemo, useState } from 'react'
import { AudioButtons } from './components/AudioButtons'
import {
  TOTAL_LESSONS,
  expressions,
  getLesson,
  getLessonWords,
  getReviewWords,
  learnedWords,
  lessons,
  words,
  wordsByCategory,
} from './data/course'
import { playFrench, stopFrench } from './lib/audio'
import { buildListeningQuiz, type QuizQuestion } from './lib/quiz'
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
import type { ProgressState, ReviewMode, TabId, Word, WordListMode } from './types'

type Screen = { name: 'tabs' } | { name: 'lesson'; day: number }

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 11) return '早安，今天也來記幾個一定用得到的法文字。'
  if (hour < 18) return '午安，花兩三分鐘，複習、聽、再自己組一句。'
  return '晚安，慢慢聽、輕輕念，今天這樣就很好。'
}

function encouragement(day: number, returningAfterGap: boolean): string {
  if (returningAfterGap) {
    return '歡迎回來。停了一陣子也完全沒關係，漏掉的一天不用補兩倍，我們接著練就好。'
  }
  if (day === TOTAL_LESSONS) {
    return '四十二天的核心字走完了。你已經能用自己的句子做一段小小的自我介紹。這很了不起。'
  }
  return '完成比完美更重要。你今天有複習、有聽、有自己組句，這就夠了。'
}

export default function App() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress())
  const [tab, setTab] = useState<TabId>('today')
  const [screen, setScreen] = useState<Screen>({ name: 'tabs' })
  const [reviewMode, setReviewMode] = useState<ReviewMode>('cards')
  const [wordMode, setWordMode] = useState<WordListMode>('vocab')
  const [celebration, setCelebration] = useState<{
    day: number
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
  const reviewPool = useMemo(() => {
    const learned = learnedWords(progress.learnedWordIds)
    return learned.length > 0 ? learned : getLessonWords(getLesson(1)!)
  }, [progress.learnedWordIds])

  const missedDays =
    progress.lastStudyDate && progress.lastStudyDate !== todayStamp()
      ? daysBetween(progress.lastStudyDate, todayStamp())
      : 0

  function completeLesson(day: number) {
    const lesson = getLesson(day)
    if (!lesson) return
    const result = applyLessonCompletion(progress, day, lesson.wordIds)
    setProgress(result.progress)
    setCelebration({ day, returningAfterGap: result.returningAfterGap })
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
            <span className="brand-fr">méthode Akiyama · 42 jours</span>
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
          onStart={() => setScreen({ name: 'lesson', day: nextDay })}
        />
      )}

      {screen.name === 'tabs' && tab === 'lessons' && (
        <LessonsView progress={progress} onOpen={(day) => setScreen({ name: 'lesson', day })} />
      )}

      {screen.name === 'tabs' && tab === 'words' && (
        <WordListView mode={wordMode} onMode={setWordMode} />
      )}

      {screen.name === 'tabs' && tab === 'review' && (
        <ReviewView
          mode={reviewMode}
          onMode={setReviewMode}
          pool={reviewPool}
          hasLearned={progress.learnedWordIds.length > 0}
        />
      )}

      {screen.name === 'tabs' && tab === 'me' && (
        <MeView progress={progress} completed={completed} onImport={setProgress} />
      )}

      {screen.name === 'lesson' && (
        <LessonView
          day={screen.day}
          onBack={() => setScreen({ name: 'tabs' })}
          onComplete={() => completeLesson(screen.day)}
        />
      )}

      {screen.name === 'tabs' && (
        <nav className="nav" aria-label="主要分頁">
          {(
            [
              ['today', '☕', '今日'],
              ['lessons', '📖', '課程'],
              ['words', '🗂️', '單字'],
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
            <h2>第 {celebration.day} 天完成了</h2>
            <p>{encouragement(celebration.day, celebration.returningAfterGap)}</p>
            <p className="muted">
              已完成 {uniqueCompletedCount(progress)} / {TOTAL_LESSONS} 天 · 累計 {progress.totalSessions}{' '}
              次練習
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
        <p>每天四步驟：複習、新字、自己組句、打卡。句子不完美也沒關係。</p>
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
          {completed >= TOTAL_LESSONS
            ? '再練一次第 42 天'
            : `開始第 ${nextDay} 天 · ${nextLessonTitle}`}
        </button>
        {progress.migratedFromV1 && completed === 0 && (
          <p className="welcome-note">
            先前的 30 天情境課進度還在，打卡天數也留著。新的秋山課程從第 1 天重新開始，舊的課次不會讓畫面出錯。
          </p>
        )}
        {missedDays > 1 && (
          <p className="welcome-note">有幾天沒見面也沒關係。隔天照原本進度接下去，多花一點時間複習即可。</p>
        )}
      </section>
      <section className="card">
        <h2 className="section-title">今天的四步驟</h2>
        <p className="muted">① 複習舊字　② 聽今天的新字　③ 自己組 1～2 句　④ 打卡。參考句可以稍後再看。</p>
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
      <h2 className="section-title">42 天秋山核心課</h2>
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
                <p>{lesson.reviewDay ? '複習日 · 2–3 分' : '2–3 分'}</p>
              </span>
              <span className="muted">{done ? '已完成' : '開始'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function WordBits({ word, hideFrench = false }: { word: Word; hideFrench?: boolean }) {
  const [revealed, setRevealed] = useState(!hideFrench)
  return (
    <article className="card phrase-card">
      <p className="muted">{word.zh}</p>
      {revealed ? (
        <>
          <p className="french">{word.french}</p>
          {word.ipa && <p className="ipa">{word.ipa}</p>}
          {word.phonetic && <p className="phonetic">慢讀提示：{word.phonetic}</p>}
          {word.note && <p className="tip">{word.note}</p>}
          {word.audio && word.speak && <AudioButtons text={word.speak} file={word.audio} />}
        </>
      ) : (
        <button className="btn btn-ghost" type="button" onClick={() => setRevealed(true)}>
          先自己說法文，再看答案
        </button>
      )}
    </article>
  )
}

function LessonView({
  day,
  onBack,
  onComplete,
}: {
  day: number
  onBack: () => void
  onComplete: () => void
}) {
  const lesson = getLesson(day)
  const [draft, setDraft] = useState('')
  const [showModel, setShowModel] = useState(false)
  if (!lesson) return null
  const newWords = getLessonWords(lesson)
  const reviewWords = getReviewWords(lesson)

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

      {reviewWords.length > 0 && (
        <section className="stack" style={{ marginBottom: 12 }}>
          <h2 className="section-title">① 複習</h2>
          <p className="muted">先看中文，自己說法文。想不起來再看答案。</p>
          {reviewWords.map((word) => (
            <WordBits key={`review-${word.id}`} word={word} hideFrench />
          ))}
        </section>
      )}

      <section className="stack" style={{ marginBottom: 12 }}>
        <h2 className="section-title">② 今天的新字</h2>
        {lesson.birthday && (
          <p className="welcome-note">
            生日月份和日期請填入你的生日。這裡不預設任何日期。月份可參考：janvier、février、mars、avril、mai、juin、juillet、août、septembre、octobre、novembre、décembre。1 號說 premier，其他日子用基數，例如 le 5 mai。
          </p>
        )}
        {newWords.map((word) => (
          <WordBits key={word.id} word={word} />
        ))}
      </section>

      <section className="card stack">
        <h2 className="section-title">③ 自己組句</h2>
        <p>{lesson.task}</p>
        <label>
          先寫下或在心裡說出你的句子
          <textarea
            className="sentence-box"
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="不評分。能表達意思就好。"
          />
        </label>
        {!showModel ? (
          <button className="btn btn-ghost btn-block" type="button" onClick={() => setShowModel(true)}>
            看看參考句
          </button>
        ) : (
          <div className="phrase-card">
            <p className="french">{lesson.model.french}</p>
            <p>{lesson.model.zh}</p>
            <p className="ipa">{lesson.model.ipa}</p>
            <p className="phonetic">慢讀提示：{lesson.model.phonetic}</p>
            <AudioButtons text={lesson.model.speak} file={lesson.model.audio} />
          </div>
        )}
        <button className="btn btn-block" type="button" onClick={onComplete}>
          ④ 今天完成了
        </button>
      </section>
    </div>
  )
}

function WordListView({
  mode,
  onMode,
}: {
  mode: WordListMode
  onMode: (mode: WordListMode) => void
}) {
  const groups = wordsByCategory()
  return (
    <div className="stack">
      <h2 className="section-title">單字表</h2>
      <div className="tabs">
        <button className={mode === 'vocab' ? 'active' : ''} type="button" onClick={() => onMode('vocab')}>
          核心單字
        </button>
        <button className={mode === 'expr' ? 'active' : ''} type="button" onClick={() => onMode('expr')}>
          表達法
        </button>
      </div>
      {mode === 'vocab' &&
        groups.map((group) => (
          <section className="stack" key={group.cat}>
            <h3 className="section-title">{group.cat}</h3>
            {group.words.map((word) => (
              <WordBits key={word.id} word={word} />
            ))}
          </section>
        ))}
      {mode === 'expr' && (
        <div className="stack">
          <p className="muted">來源整理了 {expressions.length} 個表達法。先看句型，再聽例句。</p>
          {expressions.map((item) => (
            <article className="card phrase-card" key={item.id}>
              <p className="brand-kicker">{item.kind}</p>
              <p>
                <strong>{item.zh}</strong>
              </p>
              <p className="french" style={{ fontSize: '1.35rem' }}>
                {item.pattern}
              </p>
              <p>{item.example}</p>
              <p className="muted">{item.exampleZh}</p>
              <AudioButtons text={item.speak} file={item.audio} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function ReviewView({
  mode,
  onMode,
  pool,
  hasLearned,
}: {
  mode: ReviewMode
  onMode: (mode: ReviewMode) => void
  pool: Word[]
  hasLearned: boolean
}) {
  const [cardIndex, setCardIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [listenQuestions, setListenQuestions] = useState<QuizQuestion[] | null>(null)
  const word = pool[cardIndex % pool.length]

  return (
    <div className="stack">
      <h2 className="section-title">複習小角落</h2>
      {!hasLearned && <p className="welcome-note">先完成第 1 天，這裡就會出現你的單字卡。現在可以先用 Day 1 暖身。</p>}
      <div className="tabs">
        <button className={mode === 'cards' ? 'active' : ''} type="button" onClick={() => onMode('cards')}>
          單字卡
        </button>
        <button className={mode === 'listen' ? 'active' : ''} type="button" onClick={() => onMode('listen')}>
          聽力小測
        </button>
        <button className={mode === 'vocab' ? 'active' : ''} type="button" onClick={() => onMode('vocab')}>
          已學詞彙
        </button>
      </div>

      {mode === 'cards' && word && (
        <section className="card flashcard">
          <p className="brand-kicker">
            {cardIndex + 1} / {pool.length}
          </p>
          {!flipped ? (
            <>
              <p className="french">{word.french}</p>
              {word.ipa && <p className="ipa">{word.ipa}</p>}
            </>
          ) : (
            <>
              <p>
                <strong>{word.zh}</strong>
              </p>
              {word.phonetic && <p className="phonetic">{word.phonetic}</p>}
            </>
          )}
          {word.audio && word.speak && <AudioButtons text={word.speak} file={word.audio} />}
          <div className="btn-row">
            <button className="btn btn-ghost" type="button" onClick={() => setFlipped((value) => !value)}>
              {flipped ? '看回法文' : '翻到中文'}
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                setFlipped(false)
                setCardIndex((value) => (value + 1) % pool.length)
              }}
            >
              下一張
            </button>
          </div>
        </section>
      )}

      {mode === 'listen' && !listenQuestions && (
        <section className="card">
          <p>用耳朵複習已學的字。答錯也沒關係，聽見過就是進步。</p>
          <button
            className="btn btn-block"
            type="button"
            onClick={() => setListenQuestions(buildListeningQuiz(pool, 5))}
          >
            開始聽力小測
          </button>
        </section>
      )}

      {mode === 'listen' && listenQuestions && (
        <ListenQuiz questions={listenQuestions} onBack={() => setListenQuestions(null)} />
      )}

      {mode === 'vocab' && (
        <div className="vocab-list">
          {pool.map((item) => (
            <WordBits key={item.id} word={item} />
          ))}
        </div>
      )}
    </div>
  )
}

function ListenQuiz({ questions, onBack }: { questions: QuizQuestion[]; onBack: () => void }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const question = questions[index]

  useEffect(() => {
    if (question) void playFrench({ text: question.speakText, file: question.audioFile })
  }, [question])

  if (!question) return null

  return (
    <div>
      <button className="back-link" type="button" onClick={onBack}>
        ← 返回
      </button>
      <section className="card">
        <p className="brand-kicker">
          聽力小測 · {index + 1} / {questions.length}
        </p>
        <h2 className="section-title">{question.prompt}</h2>
        <AudioButtons text={question.speakText} file={question.audioFile} />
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
              onClick={() => {
                if (!picked) setPicked(choice)
              }}
            >
              {choice}
            </button>
          )
        })}
        {picked && (
          <p className="welcome-note">
            {picked === question.answer ? '答對了，耳朵有跟上。' : `沒關係，正確答案是：${question.answer}`}
          </p>
        )}
        {picked && (
          <button
            className="btn btn-block"
            type="button"
            style={{ marginTop: 12 }}
            onClick={() => {
              if (index + 1 >= questions.length) {
                onBack()
                return
              }
              setIndex((value) => value + 1)
              setPicked(null)
            }}
          >
            {index + 1 >= questions.length ? '結束複習' : '下一題'}
          </button>
        )}
      </section>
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
        <p className="muted">進度存在這台裝置的瀏覽器裡。換手機或電腦前，記得先匯出備份。</p>
        <p className="muted">核心字 {words.length} 個，表達法 {expressions.length} 個。</p>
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

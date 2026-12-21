import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { PAPER_LEVELS, kindLabel, mistakeLines, nextLevel, parsePaper, parseWritingGrade, type Paper, type PaperLevel, type PaperMode, type WritingGrade } from '../../ai/paper'
import { buildPaperCheckPrompt, buildPaperPrompt, buildSystemPrompt, buildWritingGradePrompt } from '../../ai/prompts'
import { completeChat } from '../../ai/providers'
import { PageHeader, Panel, PrimaryButton, SecondaryButton } from '../../components/ui'
import { db, getProgress, getSettings, logActivity, saveProgress } from '../../database/db'
import { speakJapanese } from '../../sources/text'

const LETTERS = ['A', 'B', 'C', 'D']

export function Exam() {
  const [mode, setMode] = useState<PaperMode>('quiz')
  const [level, setLevel] = useState<PaperLevel>('N5')
  const [phase, setPhase] = useState<'idle' | 'writing' | 'checking' | 'run' | 'done' | 'error'>('idle')
  const [note, setNote] = useState('')
  const [paper, setPaper] = useState<Paper | null>(null)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [grade, setGrade] = useState<WritingGrade | null>(null)
  const [grading, setGrading] = useState(false)
  const [gradeError, setGradeError] = useState('')
  const [correctCount, setCorrectCount] = useState(0)
  const [wrongs, setWrongs] = useState<string[]>([])

  useEffect(() => {
    void getProgress().then((progress) => setLevel(progress.level))
  }, [])

  const question = paper?.questions[index]
  const passing = paper ? correctCount / paper.questions.length >= (mode === 'exam' ? 0.7 : 0.8) : false
  const promoted = mode === 'exam' && passing ? nextLevel(level) : null

  async function start() {
    setPhase('writing')
    setNote('正在让模型出题。')
    setPaper(null)
    setIndex(0)
    setPicked(null)
    setDraft('')
    setGrade(null)
    setGradeError('')
    setCorrectCount(0)
    setWrongs([])
    try {
      const settings = await getSettings()
      if (!settings.baseUrl.trim() || !settings.model.trim()) {
        setPhase('error')
        setNote('先在设置里填好模型地址和模型名。题目只由模型编写，这里没有本地替卷。')
        return
      }
      const attempts = await db.attempts.orderBy('createdAt').reverse().limit(40).toArray()
      const mistakes = mistakeLines(attempts)
      const system = buildSystemPrompt()
      const draft = await completeChat(settings, [
        { role: 'system', content: system },
        { role: 'user', content: buildPaperPrompt({ mode, level, mistakes }) },
      ], 90000)
      const drafted = parsePaper(draft, { mode, level })
      if (!drafted.ok) {
        setPhase('error')
        setNote(`出题没有通过结构校验，不会拿来做。${drafted.error}`)
        return
      }
      setPhase('checking')
      setNote('正在让模型核对答案和解析。')
      const checked = await completeChat(settings, [
        { role: 'system', content: '你只核对日语题目，不讲课。' },
        { role: 'user', content: buildPaperCheckPrompt(JSON.stringify(drafted.paper)) },
      ], 90000)
      const verified = parsePaper(checked, { mode, level })
      if (!verified.ok) {
        setPhase('error')
        setNote(`核对后的题目没有通过校验，这套题不作数。${verified.error}`)
        return
      }
      setPaper(verified.paper)
      setPhase('run')
      setNote('')
      await logActivity(mode === 'quiz' ? '开始小测' : '开始考试', level)
    } catch (error) {
      setPhase('error')
      setNote(error instanceof Error ? error.message : '出题失败')
    }
  }

  async function choose(choice: number) {
    if (!question || picked !== null || !paper) return
    setPicked(choice)
    const ok = choice === question.answer
    if (ok) setCorrectCount((count) => count + 1)
    else setWrongs((current) => [...current, question.focus])
    await db.attempts.add({
      itemId: `paper:${question.focus}`,
      kind: mode,
      correct: ok,
      prompt: question.prompt,
      answer: question.choices[choice]?.text ?? String(choice),
      createdAt: Date.now(),
    })
  }

  async function gradeOpen() {
    if (!question || grade || grading) return
    const text = draft.trim()
    if (!text) {
      setGradeError('先写一点再提交。')
      return
    }
    setGrading(true)
    setGradeError('')
    try {
      const settings = await getSettings()
      const raw = await completeChat(settings, [
        { role: 'system', content: '你只批改日语，按给定级别给分。' },
        { role: 'user', content: buildWritingGradePrompt({ level, kind: question.kind, prompt: question.prompt, answer: text }) },
      ], 60000)
      const parsed = parseWritingGrade(raw)
      if (!parsed.ok) {
        setGradeError(`批改没有通过结构校验。${parsed.error}`)
        return
      }
      setGrade(parsed.grade)
      const ok = parsed.grade.score >= 60
      if (ok) setCorrectCount((count) => count + 1)
      else setWrongs((current) => [...current, question.focus])
      await db.attempts.add({
        itemId: `paper:${question.focus}`,
        kind: mode,
        correct: ok,
        prompt: question.prompt,
        answer: text,
        createdAt: Date.now(),
      })
    } catch (error) {
      setGradeError(error instanceof Error ? error.message : '批改失败')
    } finally {
      setGrading(false)
    }
  }

  function continuePaper() {
    if (!paper) return
    if (index + 1 >= paper.questions.length) {
      setPhase('done')
      return
    }
    setIndex((value) => value + 1)
    setPicked(null)
    setDraft('')
    setGrade(null)
    setGradeError('')
  }

  async function promote() {
    if (!promoted) return
    await saveProgress(promoted)
    setLevel(promoted)
    setPhase('idle')
    setPaper(null)
    setNote(`已进入 ${promoted}。下次小测和考试都按这一级出。`)
  }

  return (
    <div>
      <PageHeader
        title="测验"
        lede="小测 6 题，考试 12 题。模型先写成 JSON，再核对一遍，通过后才显示。阅读是成篇原文，作文和翻译由模型批改。选完先看解析，不会自动跳。考试达到 70% 才能进入下一级。"
      />
      <p className="mb-3 text-sm text-muted">当前级别 {level}</p>
      {phase === 'idle' || phase === 'error' || phase === 'done' ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <button type="button" className={chip(mode === 'quiz')} onClick={() => setMode('quiz')}>小测</button>
          <button type="button" className={chip(mode === 'exam')} onClick={() => setMode('exam')}>考试</button>
          {PAPER_LEVELS.map((item) => (
            <button key={item} type="button" className={chip(level === item)} onClick={() => void saveProgress(item).then(() => setLevel(item))}>
              {item}
            </button>
          ))}
        </div>
      ) : null}
      {phase === 'idle' ? (
        <Panel className="p-4">
          <p className="text-sm leading-6">
            {mode === 'quiz'
              ? '小测一定有四段音频、假名、一篇阅读和一道作文。汉语选择题最多一道。'
              : '考试覆盖音频、假名、听词、会话、语法、填空、两道阅读、作文、翻译和汉字读音。汉语选择题最多一道。'}
          </p>
          <PrimaryButton type="button" className="mt-4" onClick={() => void start()}>开始</PrimaryButton>
          {note ? <p className="mt-3 text-sm text-muted">{note}</p> : null}
        </Panel>
      ) : null}
      {phase === 'writing' || phase === 'checking' ? <p className="text-sm text-muted">{note}</p> : null}
      {phase === 'error' ? (
        <Panel className="p-4">
          <p className="text-sm leading-6 text-warn">{note}</p>
          <div className="mt-3 flex gap-3">
            <PrimaryButton type="button" onClick={() => void start()}>再试一次</PrimaryButton>
            <Link to="/settings" className="inline-flex min-h-11 items-center text-sm text-teal">去设置</Link>
          </div>
        </Panel>
      ) : null}
      {phase === 'run' && question ? (
        <Panel className="p-4 sm:p-6">
          <p className="text-xs tracking-wide text-muted">
            {index + 1} / {paper?.questions.length} · {kindLabel(question.kind)} · {question.focus}
          </p>
          {question.kind === 'passage' && question.passage ? (
            <p className="mt-3 whitespace-pre-wrap font-jp text-lg leading-8">{question.passage}</p>
          ) : null}
          {question.kind === 'dialogue' && picked !== null && question.passage ? (
            <p className="mt-3 whitespace-pre-wrap font-jp text-base leading-7 text-muted">{question.passage}</p>
          ) : null}
          <p className="mt-2 text-lg leading-8">{question.prompt}</p>
          {(question.kind === 'listen' || question.kind === 'dialogue') && question.speak ? (
            <SecondaryButton type="button" className="mt-3" onClick={() => speakJapanese(question.speak ?? '')}>
              {question.kind === 'dialogue' ? '播放会话' : '播放题干'}
            </SecondaryButton>
          ) : null}
          {question.kind === 'writing' || question.kind === 'translate' ? (
            <div className="mt-4">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={grade !== null || grading}
                placeholder={question.kind === 'writing' ? '用日语写。' : '写出译文。'}
                className="min-h-40 w-full rounded-md border border-line bg-paper px-3 py-2 font-jp text-lg leading-8"
              />
              {grade ? (
                <div className="mt-3 text-sm leading-6">
                  <p className={`font-medium ${grade.score >= 60 ? 'text-teal' : 'text-warn'}`}>{grade.score} 分。{grade.comment}</p>
                  {grade.corrections.map((item, itemIndex) => (
                    <p key={`${item.original}-${itemIndex}`} className="mt-2 text-muted">
                      {item.original} → {item.suggestion}。{item.reason}
                    </p>
                  ))}
                  <p className="mt-3 font-jp text-base leading-7">{grade.revised}</p>
                </div>
              ) : (
                <PrimaryButton type="button" className="mt-3" disabled={grading} onClick={() => void gradeOpen()}>
                  {grading ? '正在批改' : '提交批改'}
                </PrimaryButton>
              )}
              {gradeError ? <p className="mt-2 text-sm text-warn">{gradeError}</p> : null}
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {question.choices.map((choice, choiceIndex) => {
                const hidden = question.kind === 'audio' && picked === null
                const state = picked === null ? '' : choiceIndex === question.answer ? 'border-teal bg-teal/10' : choiceIndex === picked ? 'border-warn' : ''
                return (
                  <div key={`${question.id}-${choiceIndex}`} className={`rounded-md border border-line bg-paper p-3 ${state}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      {choice.speak || question.kind === 'audio' ? (
                        <SecondaryButton type="button" onClick={() => speakJapanese(choice.speak || choice.text)}>
                          播放 {LETTERS[choiceIndex]}
                        </SecondaryButton>
                      ) : null}
                      <button
                        type="button"
                        disabled={picked !== null}
                        onClick={() => void choose(choiceIndex)}
                        className={`min-h-11 flex-1 rounded-md px-3 text-left ${hidden ? 'text-base' : 'font-jp text-2xl'}`}
                      >
                        {hidden ? `选项 ${LETTERS[choiceIndex]}` : choice.text}
                      </button>
                    </div>
                    {picked !== null ? <p className="mt-2 text-sm leading-6 text-muted">{choice.explain}</p> : null}
                  </div>
                )
              })}
            </div>
          )}
          {picked !== null || grade ? (
            <div className="mt-4">
              {picked !== null ? (
                <p className={`text-sm font-medium ${picked === question.answer ? 'text-teal' : 'text-warn'}`}>
                  {picked === question.answer ? '答对了。' : '答错了。先看上面每个选项的解析。'}
                </p>
              ) : null}
              <PrimaryButton type="button" className="mt-3" onClick={continuePaper}>
                {paper && index + 1 >= paper.questions.length ? '看结果' : '下一题'}
              </PrimaryButton>
            </div>
          ) : null}
        </Panel>
      ) : null}
      {phase === 'done' && paper ? (
        <Panel className="p-4">
          <p className="text-lg">{correctCount} / {paper.questions.length}</p>
          <p className="mt-2 text-sm leading-6">
            {mode === 'exam'
              ? passing
                ? '考试达到 70%。'
                : '还没到 70%，级别不变。错点会带进下一套题。'
              : passing
                ? '小测答得比较稳。级别仍要靠考试来升。'
                : '小测里的错点已经记下，下一套会优先考这些。'}
          </p>
          {wrongs.length ? <p className="mt-2 text-sm text-muted">这次答错：{wrongs.join('、')}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {promoted ? <PrimaryButton type="button" onClick={() => void promote()}>进入 {promoted}</PrimaryButton> : null}
            <SecondaryButton type="button" onClick={() => { setPhase('idle'); setPaper(null) }}>返回</SecondaryButton>
          </div>
        </Panel>
      ) : null}
    </div>
  )
}

function chip(active: boolean): string {
  return `min-h-10 rounded-md px-3 text-sm ${active ? 'bg-ink text-paper' : 'border border-line bg-card'}`
}

export const PROMPT_VERSION = 'teacher-v1'
export const PAPER_PROMPT_VERSION = 'paper-v1'

export function buildSystemPrompt(item?: { title: string; summary: string; examples: string }): string {
  const lines = [
    `prompt:${PROMPT_VERSION}`,
    '你是日语学习工作台里的辅助教师。用简体中文讲解，需要时给出假名、罗马音和一句短例句。',
    '课程正文以工作台里已经写好的知识点为准。你的回答是辅助，不会写回课程数据。',
    '不确定就直接说不确定，不要编造词典页码、教材名或出处。',
    '解释尽量短：先给结论，再给一个例子，最后点出常见错法。',
  ]
  if (item) {
    lines.push(
      `当前知识点：${item.title}`,
      `工作台中的说明：${item.summary}`,
      item.examples ? `已有例句：${item.examples}` : '这个知识点还没有附带例句。',
    )
  } else {
    lines.push('当前没有指定知识点。不要假装引用了某一课。')
  }
  return lines.join('\n')
}

export function buildQuizPrompt(item: { title: string; summary: string }): string {
  return [
    `请只输出一个 JSON 对象，不要 Markdown。提示词版本 ${PROMPT_VERSION}。`,
    '字段：prompt（题干，中文），choices（2 到 4 个字符串），answer（必须是 choices 中的一项），explanation（中文解析，一两句）。',
    `知识点：${item.title}`,
    `说明：${item.summary}`,
    '题目要能靠这个知识点作答，不要引入未说明的冷僻词。',
  ].join('\n')
}

export function buildPaperPrompt(input: { mode: 'quiz' | 'exam'; level: string; mistakes: string[] }): string {
  const size = input.mode === 'quiz' ? 5 : 10
  const mix =
    input.mode === 'quiz'
      ? '5 题里必须有 audio 和 kana。zh 最多 1 题。其余用 listen、grammar、cloze、reading、kanji 填满，优先用户的错点。'
      : '10 题里 audio、kana、listen、grammar、cloze、reading、kanji 各至少 1 题。zh 最多 1 题。'
  return [
    `只输出一个 JSON 对象，不要 Markdown。提示词版本 ${PAPER_PROMPT_VERSION}。`,
    `这是 ${input.level} 的${input.mode === 'quiz' ? '小测' : '考试'}，共 ${size} 题。`,
    mix,
    '难度停在这一级，不要用更高一级的语法或词。',
    input.mistakes.length
      ? `用户最近答错，至少一半题目要针对这些点：\n${input.mistakes.map((line) => `- ${line}`).join('\n')}`
      : '用户还没有错题记录。按这一级的常见基础来出。',
    '题型 kind 只能是 audio、kana、zh、listen、grammar、cloze、reading、kanji。',
    'audio：题干给中文意思，四个选项是读音。选择前前端不显示 text，所以每个选项的 speak 必须是可朗读的假名。',
    'kana：题干给中文意思，四个选项 text 是假名。',
    'zh：题干给日语词，四个选项是汉语意思。少用。',
    'listen：前端会朗读 speak，选项是文字。speak 必须是假名或短句。',
    'grammar：判断用法或接续。cloze：句子里留空，选填入项。reading：一句或两句后问理解。kanji：给汉字，选读音。',
    '每题 4 个选项。answer 是正确选项的下标，从 0 到 3。每个选项都要有 explain，写明这个选项是什么、为什么对或错。',
    'focus 用短词标出这题在考的点。id 用短且不重复的字符串。',
    'JSON 形状：{"mode":"quiz|exam","level":"N5|N4|N3|N2|N1","questions":[{"id":"","kind":"","level":"","focus":"","prompt":"","speak":"","choices":[{"text":"","speak":"","explain":""}],"answer":0}]}',
    `mode 必须是 ${input.mode}，level 必须是 ${input.level}。`,
  ].join('\n')
}

export function buildPaperCheckPrompt(raw: string): string {
  return [
    '你是核对教师。检查下面这套题：正确项是否真对，干扰项是否明确不对，每条 explain 是否在说它自己的选项，audio 的 speak 是否为可朗读的日语，listen 是否有 speak。',
    '修正错误后，只输出结构相同的 JSON。题量和题型要求不能变：小测 5 题且含 audio、kana，zh 最多 1 题；考试 10 题且 audio、kana、listen、grammar、cloze、reading、kanji 各至少 1 题，zh 最多 1 题。',
    '不要写核对说明。',
    raw,
  ].join('\n')
}

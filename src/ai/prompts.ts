export const PROMPT_VERSION = 'teacher-v1'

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

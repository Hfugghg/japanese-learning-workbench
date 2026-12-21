export type ProviderId = 'ollama' | 'openai'

export interface ProviderSettings {
  provider: ProviderId
  baseUrl: string
  model: string
  apiKey: string
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ConnectionResult {
  ok: boolean
  message: string
  models: string[]
}

function trimBase(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '')
}

function headersFor(settings: ProviderSettings): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (settings.provider === 'openai' && settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`
  }
  return headers
}

async function readError(response: Response): Promise<string> {
  const text = (await response.text()).trim()
  return text.slice(0, 280) || `HTTP ${response.status}`
}

export async function testConnection(settings: ProviderSettings): Promise<ConnectionResult> {
  const base = trimBase(settings.baseUrl)
  if (!base) return { ok: false, message: '请先填写服务地址。', models: [] }
  const path = settings.provider === 'ollama' ? '/api/tags' : '/models'
  try {
    const response = await fetch(`${base}${path}`, {
      headers: headersFor(settings),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) {
      return { ok: false, message: await readError(response), models: [] }
    }
    const data = (await response.json()) as {
      models?: { name?: string; id?: string }[]
      data?: { id?: string }[]
    }
    const models =
      settings.provider === 'ollama'
        ? (data.models ?? []).map((model) => model.name ?? '').filter(Boolean)
        : (data.data ?? []).map((model) => model.id ?? '').filter(Boolean)
    return {
      ok: true,
      message: models.length ? `已连通，看到 ${models.length} 个模型。` : '已连通，但没有列出模型。',
      models,
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : '连接失败'
    const hint =
      settings.provider === 'ollama'
        ? '浏览器直连 Ollama 需要服务允许这个网页的来源（OLLAMA_ORIGINS），并且地址从当前页面能够访问。'
        : '请确认地址、密钥和网络。密钥只留在这台浏览器里。'
    return { ok: false, message: `${reason}。${hint}`, models: [] }
  }
}

export async function streamChat(
  settings: ProviderSettings,
  messages: ChatMessage[],
  onDelta: (delta: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const base = trimBase(settings.baseUrl)
  if (!base) throw new Error('请先填写服务地址。')
  if (!settings.model.trim()) throw new Error('请先填写模型名。')
  const response =
    settings.provider === 'ollama'
      ? await fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: headersFor(settings),
          body: JSON.stringify({ model: settings.model.trim(), messages, stream: true }),
          signal,
        })
      : await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: headersFor(settings),
          body: JSON.stringify({ model: settings.model.trim(), messages, stream: true }),
          signal,
        })
  if (!response.ok || !response.body) {
    throw new Error(response.ok ? '服务没有返回可读内容。' : await readError(response))
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const delta = readDelta(settings.provider, line)
      if (delta) onDelta(delta)
    }
  }
  const tail = readDelta(settings.provider, buffer)
  if (tail) onDelta(tail)
}

export async function completeChat(settings: ProviderSettings, messages: ChatMessage[], timeoutMs = 45000): Promise<string> {
  let text = ''
  await streamChat(settings, messages, (delta) => {
    text += delta
  }, AbortSignal.timeout(timeoutMs))
  return text
}

function readDelta(provider: ProviderId, line: string): string {
  const trimmed = line.trim()
  if (!trimmed) return ''
  try {
    if (provider === 'ollama') {
      const json = JSON.parse(trimmed) as { message?: { content?: string } }
      return json.message?.content ?? ''
    }
    if (!trimmed.startsWith('data:')) return ''
    const data = trimmed.slice(5).trim()
    if (!data || data === '[DONE]') return ''
    const json = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] }
    return json.choices?.[0]?.delta?.content ?? ''
  } catch {
    return ''
  }
}

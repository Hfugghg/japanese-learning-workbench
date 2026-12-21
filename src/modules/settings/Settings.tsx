import { useEffect, useState } from 'react'
import { testConnection, type ProviderId } from '../../ai/providers'
import { PageHeader, Panel, PrimaryButton, SecondaryButton } from '../../components/ui'
import { defaultSettings, exportBackup, getSettings, importBackup, saveSettings, type SettingsRecord } from '../../database/db'

export function Settings() {
  const [settings, setSettings] = useState<SettingsRecord>(defaultSettings)
  const [status, setStatus] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [allowOverwrite, setAllowOverwrite] = useState(false)
  const [backupMessage, setBackupMessage] = useState('')

  useEffect(() => {
    void getSettings().then(setSettings)
  }, [])

  async function update(patch: Partial<SettingsRecord>) {
    const next = { ...settings, ...patch, id: 'app' as const }
    setSettings(next)
    await saveSettings(next)
  }

  function switchProvider(provider: ProviderId) {
    const baseUrl =
      provider === 'ollama'
        ? settings.baseUrl.includes('11434') || settings.baseUrl.trim() === ''
          ? 'http://127.0.0.1:11434'
          : settings.baseUrl
        : settings.baseUrl.includes('11434')
          ? 'https://api.openai.com/v1'
          : settings.baseUrl
    void update({ provider, baseUrl })
  }

  async function check() {
    setStatus('正在连接…')
    const result = await testConnection(settings)
    setStatus(result.message)
    setModels(result.models)
  }

  async function download() {
    const data = await exportBackup()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `jlwb-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setBackupMessage('已导出学习记录。文件里没有模型密钥。')
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    if (!allowOverwrite) {
      setBackupMessage('先勾选确认，再导入。导入会覆盖这台浏览器里的学习记录。')
      return
    }
    try {
      const data = await importBackup(JSON.parse(await file.text()) as unknown)
      setBackupMessage(`已导入 ${data.reviews.length} 条复习、${data.attempts.length} 条作答、${data.strokes.length} 条笔迹。`)
    } catch (error) {
      setBackupMessage(error instanceof Error ? `导入失败：${error.message}` : '导入失败')
    }
  }

  return (
    <div>
      <PageHeader
        title="设置"
        lede="云端密钥只写在这台浏览器的本地数据库里。不要把它放进仓库、截图或导出的学习记录。"
      />
      <Panel className="p-4">
        <h2 className="text-sm font-semibold">模型连接</h2>
        <div className="mt-3 flex gap-2">
          <button type="button" className={chip(settings.provider === 'ollama')} onClick={() => switchProvider('ollama')}>
            Ollama
          </button>
          <button type="button" className={chip(settings.provider === 'openai')} onClick={() => switchProvider('openai')}>
            OpenAI 兼容接口
          </button>
        </div>
        <label className="mt-4 block text-sm">
          服务地址
          <input
            value={settings.baseUrl}
            onChange={(event) => void update({ baseUrl: event.target.value })}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-paper px-3"
            placeholder={settings.provider === 'ollama' ? 'http://127.0.0.1:11434' : 'https://api.openai.com/v1'}
          />
        </label>
        <label className="mt-3 block text-sm">
          模型名
          <input
            value={settings.model}
            onChange={(event) => void update({ model: event.target.value })}
            className="mt-1 min-h-11 w-full rounded-md border border-line bg-paper px-3"
            placeholder={settings.provider === 'ollama' ? '例如 qwen2.5' : '例如 gpt-4.1-mini'}
          />
        </label>
        {settings.provider === 'openai' ? (
          <label className="mt-3 block text-sm">
            API Key
            <input
              type="password"
              autoComplete="off"
              value={settings.apiKey}
              onChange={(event) => void update({ apiKey: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-md border border-line bg-paper px-3"
            />
          </label>
        ) : (
          <p className="mt-3 text-sm leading-6 text-muted">
            浏览器直接访问本机 Ollama 时，需要在运行 Ollama 的机器上允许这个网页的来源。静态页面不能替你转发请求，也不能保管密钥。
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <PrimaryButton type="button" onClick={() => void check()}>
            测试连接
          </PrimaryButton>
        </div>
        {status ? <p className="mt-3 text-sm leading-6">{status}</p> : null}
        {models.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {models.slice(0, 12).map((model) => (
              <button key={model} type="button" className="rounded-md border border-line px-2 py-1 text-xs" onClick={() => void update({ model })}>
                {model}
              </button>
            ))}
          </div>
        ) : null}
      </Panel>
      <Panel className="mt-4 p-4">
        <h2 className="text-sm font-semibold">学习记录</h2>
        <p className="mt-2 text-sm leading-6 text-muted">导出的是复习、作答、笔迹和活动。导入会整份覆盖当前浏览器里的这些数据，不会带回密钥。</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <SecondaryButton type="button" onClick={() => void download()}>
            导出
          </SecondaryButton>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-line bg-card px-4 text-sm">
            选择备份文件
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>
        </div>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={allowOverwrite} onChange={(event) => setAllowOverwrite(event.target.checked)} className="mt-1" />
          我知道导入会覆盖这台浏览器里的学习记录
        </label>
        {backupMessage ? <p className="mt-3 text-sm leading-6">{backupMessage}</p> : null}
      </Panel>
    </div>
  )
}

function chip(active: boolean): string {
  return `min-h-10 rounded-md px-3 text-sm ${active ? 'bg-ink text-paper' : 'border border-line bg-card'}`
}

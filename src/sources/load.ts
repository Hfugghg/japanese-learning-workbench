const memory = new Map<string, Promise<unknown>>()

export function loadData<T>(path: string): Promise<T> {
  const url = `${import.meta.env.BASE_URL}data/${path}`
  const cached = memory.get(url)
  if (cached) return cached as Promise<T>
  const pending = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`读不到 ${path}`)
    return response.json() as Promise<T>
  })
  memory.set(url, pending)
  return pending
}

export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
export type JlptLevel = (typeof LEVELS)[number]

export function fileLevel(level: JlptLevel): string {
  return level.toLowerCase()
}

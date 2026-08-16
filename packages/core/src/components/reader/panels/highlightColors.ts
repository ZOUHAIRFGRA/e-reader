export const HIGHLIGHT_COLORS = [
  { name: 'yellow', value: '#facc15' },
  { name: 'green', value: '#4ade80' },
  { name: 'blue', value: '#60a5fa' },
  { name: 'pink', value: '#f472b6' }
] as const

export type HighlightColorName = (typeof HIGHLIGHT_COLORS)[number]['name']

export function colorValueFor(name: string): string {
  return HIGHLIGHT_COLORS.find((c) => c.name === name)?.value ?? HIGHLIGHT_COLORS[0].value
}

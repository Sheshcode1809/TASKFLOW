import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
const token = name => {
  const value = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]
  assert.ok(value, `Missing color token ${name}`)
  return value
}
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
}
function contrast(a, b) {
  const [low, high] = [luminance(token(a)), luminance(token(b))].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}
test('text and primary action tokens meet 4.5:1 contrast', () => {
  for (const [a, b] of [['ink', 'paper'], ['stone', 'paper'], ['white', 'accent'], ['accent', 'paper'], ['medium', 'paper']]) {
    assert.ok(contrast(a, b) >= 4.5, `${a} on ${b}: ${contrast(a, b).toFixed(2)}:1`)
  }
})
test('shared styles use flat surfaces and include narrow-screen rules', () => {
  assert.doesNotMatch(css, /gradient\(|box-shadow|backdrop-filter/i)
  assert.match(css, /@media \(max-width: 680px\)/)
  assert.match(css, /prefers-reduced-motion/)
})

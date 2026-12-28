import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withAppName, versionLabel } from './app-name.ts'
import { shownWords } from './en-words.ts'
import { t, setShownWords, _setLangState } from './i18n-core.ts'

describe('the name on screen', () => {
  beforeEach(() => setShownWords(shownWords))
  afterEach(() => { setShownWords(null); _setLangState('en', {}) })

  it('is Colossus in English and in a translated text', () => {
    expect(t('Reload openGym')).toBe('Reload Colossus')
    _setLangState('de', { 'Reload openGym': 'openGym neu laden' })
    expect(t('Reload openGym')).toBe('Colossus neu laden')
  })
  it('names the backup folder this app writes to', () => {
    expect(withAppName('Saves to Documents/openGym', 'Saves to Documents/openGym')).toBe('Saves to Documents/Colossus')
  })
  it('reads right after a French or Catalan elision', () => {
    expect(withAppName('l’app d’openGym', 'x')).toBe('l’app de Colossus')
    expect(withAppName('avant qu’openGym', 'x')).toBe('avant que Colossus')
  })
  it('leaves texts about openGym itself alone', () => {
    for (const s of ['Support openGym', 'Get openGym for Wear OS', 'based on openGym by Duarte Santos', 'Rate openGym on Google Play']) expect(t(s)).toBe(s)
    _setLangState('de', { 'Support openGym': 'openGym unterstützen' })
    expect(t('Support openGym')).toBe('openGym unterstützen')
  })
  it('lets a missing text through, as an own exercise without equipment has', () => {
    expect(t(undefined)).toBeUndefined()
  })
  it('leaves a name somebody typed alone', () => {
    expect(t('Hello {0}', 'openGym')).toBe('Hello openGym')
  })
})

describe('versionLabel', () => {
  it('a Colossus release shows its own number, not openGym\'s version', () => {
    expect(versionLabel('1.4.7+3')).toBe('3')
    expect(versionLabel('1.4.7+12')).toBe('12')
  })
  it('a build without a release number shows what it has', () => {
    for (const v of ['1.4.7', '1.4.7+2026-09-18.2', 'test']) expect(versionLabel(v)).toBe(v)
  })
})

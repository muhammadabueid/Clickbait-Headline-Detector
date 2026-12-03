import { ar } from './ar'
import { en } from './en'

describe('i18n', () => {
  it('Arabic has exactly the English keys', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort())
  })
  it('no empty translations', () => {
    for (const [k, v] of [...Object.entries(en), ...Object.entries(ar)]) expect(v.trim(), k).not.toBe('')
  })
})

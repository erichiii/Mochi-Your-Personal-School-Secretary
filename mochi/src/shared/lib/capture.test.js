import { describe, expect, it } from 'vitest'
import { notebookFromPath, parseQuickCard } from './capture'

describe('parseQuickCard', () => {
  it('splits on :: or |', () => {
    expect(parseQuickCard('ATP :: energy currency')).toEqual({ front: 'ATP', back: 'energy currency' })
    expect(parseQuickCard('Osmosis | water moves across a membrane')).toEqual({ front: 'Osmosis', back: 'water moves across a membrane' })
  })

  it('only splits on the first separator', () => {
    expect(parseQuickCard('a :: b :: c')).toEqual({ front: 'a', back: 'b :: c' })
  })

  it('ignores text without a separator or with an empty side', () => {
    expect(parseQuickCard('Read chapter 5')).toBeNull()
    expect(parseQuickCard('C++ or C#')).toBeNull()
    expect(parseQuickCard(':: only back')).toBeNull()
  })
})

describe('notebookFromPath', () => {
  it('reads the notebook id', () => {
    expect(notebookFromPath('/notes/4/12')).toBe(4)
    expect(notebookFromPath('/notes/4')).toBe(4)
    expect(notebookFromPath('/notes')).toBeNull()
    expect(notebookFromPath(null)).toBeNull()
  })
})

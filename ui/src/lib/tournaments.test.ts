import { describe, expect, it } from 'vitest'
import type { TournamentMatchView, TournamentView } from '@/bindings'
import { finishText, isLive, liveText, roundLabel, roundRows, roundsText, sideTotal } from './tournaments'

function match(overrides: Partial<TournamentMatchView> = {}): TournamentMatchView {
  return {
    token: 'm1',
    state: 'complete',
    result: 'W',
    opponentName: 'Qopponent',
    opponentArchetype: null,
    games: [
      { result: 'W', onPlay: true },
      { result: 'L', onPlay: false },
      { result: 'W', onPlay: null },
    ],
    startedAtMs: Date.UTC(2026, 9, 6, 12, 0),
    durationSeconds: 1500,
    round: 1,
    stage: null,
    notes: null,
    ...overrides,
  }
}

function tournament(matches: TournamentMatchView[]): TournamentView {
  return {
    eventId: 500,
    name: 'Tournament 500 (06-10-2026)',
    format: 'Modern',
    startedAtMs: Date.UTC(2026, 9, 6, 12, 0),
    versionLabel: 'v1',
    results: ['W'],
    matches,
    avgMatchSeconds: 1500,
    gameWins: 2,
    gameLosses: 1,
    onPlayRecord: { wins: 1, losses: 0 },
    onDrawRecord: { wins: 0, losses: 1 },
    matchesCount: matches.length,
    inProgressCount: 0,
    wins: 1,
    losses: 0,
    finish: null,
    place: null,
    players: null,
    cutSize: null,
  }
}

describe('roundLabel', () => {
  it('names the round as 0.x did', () => {
    expect(roundLabel(1)).toBe('R1')
    expect(roundLabel(12)).toBe('R12')
  })

  it('is a dash when the round is unknown', () => {
    expect(roundLabel(null)).toBe('-')
  })

  it('keeps the number for a Swiss round', () => {
    expect(roundLabel(3, { kind: 'swiss' })).toBe('R3')
  })

  it('names playoff rounds by the players left', () => {
    expect(roundLabel(7, { kind: 'playoff', players: 16 })).toBe('Top 16')
    expect(roundLabel(7, { kind: 'playoff', players: 8 })).toBe('QF')
    expect(roundLabel(8, { kind: 'playoff', players: 4 })).toBe('SF')
    expect(roundLabel(9, { kind: 'playoff', players: 2 })).toBe('Final')
  })
})

describe('isLive', () => {
  it('is live while the match has no result', () => {
    expect(isLive(match({ state: 'in_progress', result: null }))).toBe(true)
    expect(isLive(match({ state: 'ended', result: null }))).toBe(true)
    expect(isLive(match())).toBe(false)
  })
})

describe('roundRows', () => {
  it('turns every match into a rounds table row, in order', () => {
    const rows = roundRows(
      tournament([
        match({ opponentArchetype: 'Qburn' }),
        match({
          token: 'm2',
          state: 'in_progress',
          result: null,
          opponentName: null,
          games: [{ result: 'L', onPlay: true }],
          durationSeconds: null,
          round: 2,
        }),
      ]),
    )
    expect(rows).toEqual([
      {
        token: 'm1',
        round: 'R1',
        cutBefore: null,
        live: false,
        won: true,
        opponent: 'Qopponent',
        archetype: 'Qburn',
        games: [
          { text: 'Win', tone: 'text-success', side: 'OTP' },
          { text: 'Loss', tone: 'text-destructive', side: 'OTD' },
          { text: 'Win', tone: 'text-success', side: null },
        ],
        time: '25m',
      },
      {
        token: 'm2',
        round: 'R2',
        cutBefore: null,
        live: true,
        won: null,
        opponent: null,
        archetype: null,
        games: [{ text: 'Loss', tone: 'text-destructive', side: 'OTP' }, null, null],
        time: '-',
      },
    ])
  })

  it('reads a lost match as not won', () => {
    expect(roundRows(tournament([match({ result: 'L' })]))[0]!.won).toBe(false)
  })

  it('always gives three game cells and shows only the first three games', () => {
    const games = [1, 2, 3, 4].map(() => ({ result: 'W' as const, onPlay: true }))
    expect(roundRows(tournament([match({ games })]))[0]!.games).toHaveLength(3)
    expect(roundRows(tournament([match({ games: [] })]))[0]!.games).toEqual([null, null, null])
  })

  it('marks the cut before the first playoff round', () => {
    const rows = roundRows({
      ...tournament([
        match({ round: 6, stage: { kind: 'swiss' } }),
        match({ token: 'm2', round: 7, stage: { kind: 'playoff', players: 8 } }),
        match({ token: 'm3', round: 8, stage: { kind: 'playoff', players: 4 } }),
      ]),
      cutSize: 8,
    })
    expect(rows.map((row) => [row.round, row.cutBefore])).toEqual([
      ['R6', null],
      ['QF', 'Top 8'],
      ['SF', null],
    ])
  })

  it('names the cut from the first playoff round when the cut size is unknown', () => {
    const rows = roundRows(tournament([match({ round: 10, stage: { kind: 'playoff', players: 16 } })]))
    expect(rows[0]!.cutBefore).toBe('Top 16')
  })

  it('shows a dash without a duration', () => {
    expect(roundRows(tournament([match({ durationSeconds: null })]))[0]!.time).toBe('-')
  })
})

describe('roundsText and liveText', () => {
  it('counts rounds as 0.x did', () => {
    expect(roundsText(1)).toBe('1 round')
    expect(roundsText(0)).toBe('0 rounds')
    expect(roundsText(3)).toBe('3 rounds')
  })

  it('counts live matches', () => {
    expect(liveText(2)).toBe('2 live')
  })
})

describe('sideTotal', () => {
  it('adds wins and losses on one side', () => {
    expect(sideTotal({ wins: 3, losses: 2 })).toBe(5)
  })
})


describe('finishText', () => {
  const finished = (overrides: Partial<TournamentView>) => ({ ...tournament([match()]), ...overrides })

  it('is empty while the event goes on or without a standing', () => {
    expect(finishText(tournament([match()]))).toBeNull()
  })

  it('crowns the winner', () => {
    expect(finishText(finished({ finish: 'trophied', place: 1, cutSize: 8 }))).toBe('Winner')
  })

  it('gives a top cut finish its cut and place', () => {
    expect(finishText(finished({ finish: 'top_cut', place: 5, cutSize: 8 }))).toBe('Top 8 · 5th')
    expect(finishText(finished({ finish: 'top_cut', place: null, cutSize: 8 }))).toBe('Top 8')
    expect(finishText(finished({ finish: 'top_cut', place: 2, cutSize: null }))).toBe('2nd')
  })

  it('gives a Swiss finish its place among the players', () => {
    expect(finishText(finished({ finish: 'missed_cut', place: 37, players: 302 }))).toBe('37th of 302')
    expect(finishText(finished({ finish: 'complete', place: 4, players: null }))).toBe('4th')
    expect(finishText(finished({ finish: 'missed_cut', place: null }))).toBeNull()
  })

  it('says when the account dropped', () => {
    expect(finishText(finished({ finish: 'dropped' }))).toBe('Dropped')
    expect(finishText(finished({ finish: 'eliminated' }))).toBeNull()
  })
})

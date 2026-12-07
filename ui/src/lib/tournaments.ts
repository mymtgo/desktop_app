import type { RoundStageView, TournamentMatchView, TournamentView, WinLossView } from '@/bindings'
import { ordinal, placeText } from '@/lib/eventText'
import { durationText, gameCell, NO_VALUE } from '@/lib/leagues'

/**
 * Display helpers for the deck Tournaments tab (0.x `TournamentCard`). The
 * backend gives the name, the version span (`v1`, or `v1` to `v3` over several
 * versions) and the counts; these shape them for the card and its rounds table.
 * Durations and game cells read as the league matches table does (`lib/leagues`).
 */

/** One Game 1 to 3 cell: "Win (OTP)"; null for a game not played. */
export type GameCell = ReturnType<typeof gameCell>

/** One rounds table row. */
export type RoundRow = {
  token: string
  /** `R3`, or the playoff round (`QF`); a dash when the round is unknown. */
  round: string
  /** `Top 8` on the first playoff round, for the cut divider above it. */
  cutBefore: string | null
  /** In progress: the Result cell shows a pulsing Live dot. */
  live: boolean
  /** null while live. */
  won: boolean | null
  opponent: string | null
  /** The opponent seat's archetype; null shows "Unknown". */
  archetype: string | null
  /** Always three cells. */
  games: GameCell[]
  time: string
}

/** The playoff round with `players` left: `Top 16`, `QF`, `SF`, `Final`. */
function playoffLabel(players: number): string {
  if (players === 2) return 'Final'
  if (players === 4) return 'SF'
  if (players === 8) return 'QF'
  return `Top ${players}`
}

/**
 * `R3` for a Swiss round, as 0.x labelled rounds; a playoff round by its
 * stage. Without a stage (no stored standing) the number stays.
 */
export function roundLabel(round: number | null, stage: RoundStageView | null = null): string {
  if (stage?.kind === 'playoff') return playoffLabel(stage.players)
  return round === null ? NO_VALUE : `R${round}`
}

/** A match still being played has no result yet (0.x showed "Live"). */
export function isLive(match: TournamentMatchView): boolean {
  return match.result === null
}

/** The rounds table, one row per deck match in start order. */
export function roundRows(tournament: TournamentView): RoundRow[] {
  const firstPlayoff = tournament.matches.findIndex((match) => match.stage?.kind === 'playoff')
  return tournament.matches.map((match, index) => {
    const live = isLive(match)
    return {
      token: match.token,
      round: roundLabel(match.round, match.stage),
      cutBefore: index === firstPlayoff ? cutLabel(tournament, match.stage) : null,
      live,
      won: live ? null : match.result === 'W',
      opponent: match.opponentName,
      archetype: match.opponentArchetype,
      games: [0, 1, 2].map((index) => gameCell(match.games[index])),
      time: durationText(match.durationSeconds),
    }
  })
}

/** `Top 8`: the event's cut, else the players of its first playoff round. */
function cutLabel(tournament: TournamentView, stage: RoundStageView | null): string | null {
  if (tournament.cutSize !== null) return `Top ${tournament.cutSize}`
  return stage?.kind === 'playoff' ? `Top ${stage.players}` : null
}

/**
 * How the event ended, for the card header: `Winner`, `Top 8 · 5th`,
 * `37th of 302`, `Dropped`. Null while the event goes on, without a stored
 * standing, or when there is nothing worth saying.
 */
export function finishText(tournament: TournamentView): string | null {
  const { finish, place, players, cutSize } = tournament
  switch (finish) {
    case 'trophied':
      return 'Winner'
    case 'top_cut': {
      const cut = cutSize === null ? null : `Top ${cutSize}`
      if (cut !== null && place !== null) return `${cut} · ${ordinal(place)}`
      return cut ?? (place === null ? 'Top cut' : ordinal(place))
    }
    case 'missed_cut':
    case 'complete':
      return place === null ? null : placeText(place, players)
    case 'dropped':
      return 'Dropped'
    default:
      return null
  }
}

/** "1 round", "3 rounds". */
export function roundsText(count: number): string {
  return `${count} ${count === 1 ? 'round' : 'rounds'}`
}

/** "2 live". */
export function liveText(count: number): string {
  return `${count} live`
}

/** Games played on one side (0.x showed the total, not the record). */
export function sideTotal(record: WinLossView): number {
  return record.wins + record.losses
}

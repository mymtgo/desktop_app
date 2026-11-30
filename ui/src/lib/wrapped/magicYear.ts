import { setReleases, type SetRelease } from '@/lib/wrapped/sets'

/**
 * The year in Magic itself, for the opening cards (Wrapped spec): the sets,
 * the big events' winning decks as one sentence, and the cards banned or
 * restricted. Hard coded per year from Wizards' announcements and coverage;
 * a year with nothing listed shows only what it has.
 */
export type BanChange = { format: string; cards: string[]; date: string; restricted?: boolean }

/** One ban as a tile: the card, the format it left and when, as shown under its image. */
export type BannedCard = { name: string; format: string; date: string }

/** The winners sentence: plain text and winning decks (never players), in order. */
export type WinnersPart = string | { deck: string }

export type MagicYear = {
  sets: SetRelease[]
  winners: WinnersPart[]
  bans: BanChange[]
}

const YEARS: Record<number, Omit<MagicYear, 'sets'>> = {
  // Winners: magic.gg coverage of the three Pro Tours and World
  // Championship 32. Banned and restricted: magic.wizards.com, 18 May,
  // 29 Jun, 10 Aug and 30 Nov 2026 (MTGO formats only, so not Timeless or
  // Brawl; unbans are left out).
  2026: {
    winners: [
      { deck: 'Dimir Excruciator' },
      ' and ',
      { deck: 'Selesnya Landfall' },
      ' won the Standard Pro Tours, ',
      { deck: 'Simic Neoform' },
      ' took the Modern one, and ',
      { deck: 'Izzet Mission' },
      ' won the World Championship.',
    ],
    bans: [
      { format: 'Standard', cards: ['Badgermole Cub', "Stormchaser's Talent", 'Gran-Gran'], date: '2026-08-10' },
      { format: 'Pioneer', cards: ['Cori-Steel Cutter'], date: '2026-05-18' },
      { format: 'Pioneer', cards: ['Wildgrowth Walker', 'Badgermole Cub', 'Academic Dispute', 'Monstrous Rage'], date: '2026-11-30' },
      { format: 'Modern', cards: ["Phlage, Titan of Fire's Fury", 'Lotus Field'], date: '2026-05-18' },
      { format: 'Modern', cards: ['Basking Broodscale', 'Malevolent Rumble'], date: '2026-11-30' },
      { format: 'Legacy', cards: ['Undercity Informer', 'Candelabra of Tawnos', 'The Fantasticar'], date: '2026-08-10' },
      { format: 'Vintage', cards: ['The Fantasticar'], date: '2026-08-10', restricted: true },
      { format: 'Pauper', cards: ['Seeker of Skybreak'], date: '2026-06-29' },
    ],
  },
}

export function magicYear(year: number): MagicYear {
  const facts = YEARS[year] ?? { winners: [], bans: [] }
  return { sets: setReleases(year), ...facts }
}

/**
 * Every ban as its own tile, newest first: a card banned in two formats shows
 * twice, each with its own format and month. Bans from the same day keep
 * their listed order.
 */
export function bannedCards(year: number): BannedCard[] {
  const out: BannedCard[] = []
  for (const ban of magicYear(year).bans) {
    const format = ban.restricted ? `${ban.format} (restricted)` : ban.format
    for (const name of ban.cards) out.push({ name, format, date: ban.date })
  }
  // Array sort is stable, so same-day bans keep their order.
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

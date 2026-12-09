//! The `limited:` deck of a limited run (draft sync spec section A).
//!
//! A limited run (an Arena course, an MTGO league draft or sealed run, a
//! Swiss or elimination Tournament Draft) has no deck file. Its deck is a
//! `decks` row the sync makes, format `Limited` with a `limited:` MTGO id,
//! holding one version per distinct registered deck of the run. The run's
//! `leagues` row and its matches point at it, so they pass the cloud sync's
//! deck gate like any constructed deck. Both syncs call `link_run_deck`:
//! `arena_run_sync` with the course deck (`limited:arena_<course id>`) and
//! `league_sync` with the MTGO keys (`mtgo_run_deck_key`).

use std::collections::HashMap;

use leagues::LeagueKind;
use rusqlite::{OptionalExtension, Transaction, params};

use crate::StoreError;
use crate::limited::{registered, stored_cards};

/// One registered deck of a run: the match that registered it, its
/// signature (`crate::limited::registered`) and when it was captured.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct RunRegisteredDeck {
    pub match_token: String,
    pub signature: String,
    pub captured_at: i64,
}

/// What `link_run_deck` needs of one run.
pub(crate) struct RunDeck<'a> {
    pub account_id: i64,
    /// The deck's key (`decks.mtgo_id`), starting `limited:`.
    pub mtgo_id: String,
    /// The name a new deck takes (the run's name).
    pub name: &'a str,
    /// The run's `leagues` row; `None` for a run without one (a Tournament
    /// Draft).
    pub league_id: Option<i64>,
    /// Oldest first: the last one is the run's newest version.
    pub decks: &'a [RunRegisteredDeck],
    /// The run's matches.
    pub match_tokens: &'a [String],
    /// Whether a missing deck may be made here: true for a run this device
    /// recorded (and every Arena course run, which each device folds from
    /// its own log). A run pulled from another device links the deck that
    /// device made, which its deck bundle brings; made here, it would be a
    /// second owner of the same client id, pushed back as this device's.
    pub may_create: bool,
}

/// Make or adopt the run's deck and link the run and its matches to it.
///
/// The deck is the one with the run's key under the run's account (one with
/// no account is adopted), else a new one when the run has a registered
/// deck and `may_create` (a pulled run waits for its pulled deck). Each registered deck is a version, dated by its earliest capture.
/// The run's row (when it has one) names the deck and its newest version.
/// Each run match without a deck plays the version of its own registered
/// deck, else the newest; a match already on a version of this deck moves
/// with its registered deck; a match on any other deck is never moved.
///
/// Returns the deck id: `None` when the key belongs to another account, or
/// when there is no deck and none may be made (no registered deck, or a
/// pulled run). Writes
/// only what changed, so a second call writes nothing.
pub(crate) fn link_run_deck(
    tx: &Transaction,
    run: &RunDeck,
    now_ms: i64,
) -> Result<Option<i64>, StoreError> {
    let existing: Option<(i64, Option<i64>)> = tx
        .prepare_cached("SELECT id, account_id FROM decks WHERE mtgo_id = ?1")?
        .query_row([&run.mtgo_id], |row| Ok((row.get(0)?, row.get(1)?)))
        .optional()?;
    let deck_id = match existing {
        Some((_, Some(owner))) if owner != run.account_id => return Ok(None),
        Some((deck_id, owner)) => {
            if owner.is_none() {
                tx.prepare_cached("UPDATE decks SET account_id = ?2 WHERE id = ?1")?
                    .execute(params![deck_id, run.account_id])?;
            }
            deck_id
        }
        None if run.decks.is_empty() || !run.may_create => return Ok(None),
        None => tx
            .prepare_cached(
                "INSERT INTO decks (mtgo_id, account_id, name, format, created_at, updated_at,
                     source)
                 VALUES (?1, ?2, ?3, 'Limited', ?4, ?4, 'file')
                 RETURNING id",
            )?
            .query_row(
                params![run.mtgo_id, run.account_id, run.name, now_ms],
                |row| row.get(0),
            )?,
    };

    let mut version_by_token: HashMap<&str, i64> = HashMap::new();
    let mut newest: Option<i64> = None;
    for deck in run.decks {
        let version_id = upsert_version(tx, deck_id, &deck.signature, deck.captured_at)?;
        version_by_token.insert(deck.match_token.as_str(), version_id);
        newest = Some(version_id);
    }
    if newest.is_none() {
        newest = tx
            .prepare_cached(
                "SELECT id FROM deck_versions WHERE deck_id = ?1
                 ORDER BY modified_at DESC, id DESC LIMIT 1",
            )?
            .query_row([deck_id], |row| row.get(0))
            .optional()?;
    }
    if let Some(league_id) = run.league_id {
        tx.prepare_cached(
            "UPDATE leagues SET deck_id = ?2, deck_version_id = ?3
             WHERE id = ?1 AND (deck_id IS NOT ?2 OR deck_version_id IS NOT ?3)",
        )?
        .execute(params![league_id, deck_id, newest])?;
    }

    for token in run.match_tokens {
        let (version, may_move) = match version_by_token.get(token.as_str()) {
            Some(version) => (Some(*version), true),
            None => (newest, false),
        };
        let Some(version) = version else {
            continue;
        };
        tx.prepare_cached(
            "UPDATE matches SET deck_version_id = ?2
             WHERE token = ?1 AND deck_version_id IS NOT ?2
               AND (deck_version_id IS NULL
                    OR (?3 AND deck_version_id IN (SELECT id FROM deck_versions
                                                   WHERE deck_id = ?4)))",
        )?
        .execute(params![token, version, may_move, deck_id])?;
    }
    Ok(Some(deck_id))
}

/// The version of `signature` on the deck, dated by its earliest capture:
/// made when new, moved earlier when `captured_at` is earlier, else left
/// as it is (no write).
fn upsert_version(
    tx: &Transaction,
    deck_id: i64,
    signature: &str,
    captured_at: i64,
) -> Result<i64, StoreError> {
    let found: Option<(i64, i64)> = tx
        .prepare_cached(
            "SELECT id, modified_at FROM deck_versions WHERE deck_id = ?1 AND signature = ?2",
        )?
        .query_row(params![deck_id, signature], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })
        .optional()?;
    match found {
        Some((id, modified_at)) => {
            if captured_at < modified_at {
                tx.prepare_cached("UPDATE deck_versions SET modified_at = ?2 WHERE id = ?1")?
                    .execute(params![id, captured_at])?;
            }
            Ok(id)
        }
        None => Ok(tx
            .prepare_cached(
                "INSERT INTO deck_versions (deck_id, signature, modified_at) VALUES (?1, ?2, ?3)
                 RETURNING id",
            )?
            .query_row(params![deck_id, signature, captured_at], |row| row.get(0))?),
    }
}

/// The key of an MTGO limited run's deck: a draft's is `limited:<draft
/// token>` (0.x's own key), a sealed run's `limited:sealed_<league sync
/// client id>`. `None` for a constructed run, or when the token or client
/// id is not known.
pub(crate) fn mtgo_run_deck_key(
    kind: LeagueKind,
    draft_token: Option<&str>,
    league_client_id: Option<&str>,
) -> Option<String> {
    match kind {
        LeagueKind::Draft => draft_token.map(|token| format!("limited:{token}")),
        LeagueKind::Sealed => league_client_id.map(|id| format!("limited:sealed_{id}")),
        LeagueKind::Constructed => None,
    }
}

/// The registered decks of an MTGO run's matches, oldest capture first (a
/// tie keeps match order): each match's stored snapshot, the sync's
/// (`registered`) over 0.x's (`imported`). A match without one is left out.
pub(crate) fn mtgo_registered_decks(
    tx: &Transaction,
    match_tokens: &[String],
) -> Result<Vec<RunRegisteredDeck>, StoreError> {
    let mut decks = Vec::new();
    for token in match_tokens {
        let snapshot: Option<(String, i64)> = tx
            .prepare_cached(
                "SELECT s.cards, s.captured_at FROM limited_deck_snapshots s
                 JOIN matches m ON m.id = s.match_id
                 WHERE m.token = ?1
                 ORDER BY s.source = 'registered' DESC LIMIT 1",
            )?
            .query_row([token], |row| Ok((row.get(0)?, row.get(1)?)))
            .optional()?;
        let Some((cards, captured_at)) = snapshot else {
            continue;
        };
        let deck = registered(token, captured_at, stored_cards(&cards)?);
        decks.push(RunRegisteredDeck {
            match_token: token.clone(),
            signature: deck.signature,
            captured_at,
        });
    }
    decks.sort_by_key(|deck| deck.captured_at);
    Ok(decks)
}

/// SQL true when deck `alias` is an MTGO limited run's deck: a `limited:`
/// deck that is not an Arena course deck (`limited:arena_`). The reads that
/// show constructed decks leave these out, as they did while MTGO limited
/// matches had no deck; an Arena course deck keeps showing where it did.
pub(crate) fn mtgo_run_deck_sql(alias: &str) -> String {
    format!(
        "({alias}.mtgo_id LIKE 'limited:%' AND {alias}.mtgo_id NOT LIKE 'limited:arena!_%' \
         ESCAPE '!')"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_draft_is_keyed_by_its_draft_token_and_a_sealed_run_by_its_client_id() {
        assert_eq!(
            mtgo_run_deck_key(LeagueKind::Draft, Some("q-draft"), Some("q-l_1")),
            Some("limited:q-draft".to_string())
        );
        assert_eq!(
            mtgo_run_deck_key(LeagueKind::Sealed, Some("q-draft"), Some("q-l_1")),
            Some("limited:sealed_q-l_1".to_string())
        );
        assert_eq!(
            mtgo_run_deck_key(LeagueKind::Draft, None, Some("q-l_1")),
            None
        );
        assert_eq!(
            mtgo_run_deck_key(LeagueKind::Sealed, Some("q-draft"), None),
            None
        );
        assert_eq!(
            mtgo_run_deck_key(LeagueKind::Constructed, Some("q-draft"), Some("q-l_1")),
            None
        );
    }

    #[test]
    fn the_mtgo_run_deck_rule_leaves_constructed_and_arena_course_decks_out() {
        let (_dir, conn) = crate::test_support::db("limited-decks-sql");
        let mut matched = Vec::new();
        for mtgo_id in [
            "limited:q-draft",
            "limited:sealed_q-l_1",
            "limited:arena_q-course",
            "limited:arenaq",
            "900",
        ] {
            let yes: bool = conn
                .query_row(
                    &format!(
                        "SELECT {} FROM (SELECT ?1 AS mtgo_id) d",
                        mtgo_run_deck_sql("d")
                    ),
                    [mtgo_id],
                    |row| row.get(0),
                )
                .expect("rule");
            if yes {
                matched.push(mtgo_id);
            }
        }
        assert_eq!(
            matched,
            vec!["limited:q-draft", "limited:sealed_q-l_1", "limited:arenaq"]
        );
    }
}

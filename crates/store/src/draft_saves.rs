//! MTGO's saved draft decks are limited decks.
//!
//! When a draft deck is saved from MTGO's deck editor it lands in the deck
//! folder as a `CFREEFORM` deck named `yyyy.mm.dd-<event>-D-<n>`, for example
//! `2026.12.06-Cube Spotlight Series x3-D-01`. The format says nothing about
//! limited play, so the name is the only sign. Every place that tells limited
//! decks from constructed ones uses [`limited_deck_sql`], so the rule lives
//! here once.

use rusqlite::Connection;
use rusqlite::functions::FunctionFlags;

/// True when a deck with this MTGO format code and name is a saved draft deck.
pub fn is_mtgo_draft_save(format: Option<&str>, name: &str) -> bool {
    if format != Some("CFREEFORM") {
        return false;
    }
    has_date_prefix(name) && has_draft_suffix(&name[11..])
}

/// `yyyy.mm.dd-`: ten bytes of date, then the hyphen.
fn has_date_prefix(name: &str) -> bool {
    let bytes = name.as_bytes();
    if bytes.len() < 11 || bytes[10] != b'-' {
        return false;
    }
    bytes[..10].iter().enumerate().all(|(at, byte)| match at {
        4 | 7 => *byte == b'.',
        _ => byte.is_ascii_digit(),
    })
}

/// `<event>-D-<digits>`, the event not empty (it may hold hyphens).
fn has_draft_suffix(rest: &str) -> bool {
    match rest.rsplit_once("-D-") {
        Some((event, number)) => {
            !event.is_empty()
                && !number.is_empty()
                && number.bytes().all(|byte| byte.is_ascii_digit())
        }
        None => false,
    }
}

/// Registers the SQL function `mtgo_draft_save(format, name)` on `conn`.
/// Every connection the store opens calls this.
pub fn register(conn: &Connection) -> rusqlite::Result<()> {
    conn.create_scalar_function(
        "mtgo_draft_save",
        2,
        FunctionFlags::SQLITE_UTF8 | FunctionFlags::SQLITE_DETERMINISTIC,
        |ctx| {
            let format: Option<String> = ctx.get(0)?;
            let name: Option<String> = ctx.get(1)?;
            Ok(is_mtgo_draft_save(
                format.as_deref(),
                name.as_deref().unwrap_or(""),
            ))
        },
    )
}

/// A SQL boolean, true when the deck row `alias` is a limited deck: format
/// `Limited`, a `limited:` MTGO id, or a saved draft deck.
pub fn limited_deck_sql(alias: &str) -> String {
    format!(
        "({alias}.format = 'Limited' OR {alias}.mtgo_id LIKE 'limited:%' \
         OR mtgo_draft_save({alias}.format, {alias}.name))"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_dated_freeform_deck_ending_in_d_and_a_number_is_a_draft_save() {
        assert!(is_mtgo_draft_save(
            Some("CFREEFORM"),
            "2026.12.06-Cube Spotlight Series x3-D-01"
        ));
        assert!(is_mtgo_draft_save(
            Some("CFREEFORM"),
            "2026.12.06-Q-Event-With-Hyphens-D-4"
        ));
        assert!(is_mtgo_draft_save(
            Some("CFREEFORM"),
            "2026.12.06-Q Event-D-123"
        ));
    }

    #[test]
    fn other_freeform_names_and_other_formats_are_not() {
        assert!(!is_mtgo_draft_save(Some("CFREEFORM"), "Cube-D-1"));
        assert!(!is_mtgo_draft_save(Some("CFREEFORM"), "2026.12.06 my deck"));
        assert!(!is_mtgo_draft_save(
            Some("CFREEFORM"),
            "2026.12.06-Q Event-D-"
        ));
        assert!(!is_mtgo_draft_save(Some("CFREEFORM"), "2026.12.06-D-01"));
        assert!(!is_mtgo_draft_save(
            Some("CMODERN"),
            "2026.12.06-Q Event-D-01"
        ));
        assert!(!is_mtgo_draft_save(None, "2026.12.06-Q Event-D-01"));
    }

    #[test]
    fn the_sql_function_and_rule_agree_with_the_rust_one() {
        let conn = Connection::open_in_memory().expect("open");
        register(&conn).expect("register");
        conn.execute_batch(
            "CREATE TABLE decks (format TEXT, name TEXT, mtgo_id TEXT);
             INSERT INTO decks VALUES ('CFREEFORM', '2026.12.06-Qevent-D-01', 'a');
             INSERT INTO decks VALUES ('CFREEFORM', 'Qfreeform', 'b');
             INSERT INTO decks VALUES ('Limited', 'Qpool', 'c');
             INSERT INTO decks VALUES ('CMODERN', 'Qrun', 'limited:d');
             INSERT INTO decks VALUES (NULL, 'Qnone', 'e');",
        )
        .expect("seed");
        let sql = format!(
            "SELECT mtgo_id FROM decks d WHERE {} ORDER BY mtgo_id",
            limited_deck_sql("d")
        );
        let mut statement = conn.prepare(&sql).expect("prepare");
        let ids: Vec<String> = statement
            .query_map([], |row| row.get(0))
            .expect("query")
            .collect::<Result<_, _>>()
            .expect("rows");
        assert_eq!(ids, ["a", "c", "limited:d"]);
    }

    /// Every connection the store opens has the function: the reader, which
    /// the pages read through, and the data console's read-only one (its
    /// authorizer allows functions).
    #[test]
    fn the_reader_and_the_console_connection_have_the_function() {
        let (dir, writer) = crate::test_support::db("draft-saves-connections");
        writer
            .execute(
                "INSERT INTO decks (mtgo_id, name, format, created_at, updated_at, source)
                 VALUES ('111', '2026.12.06-Qevent-D-01', 'CFREEFORM', 1, 1, 'file'),
                        ('222', 'Qfreeform', 'CFREEFORM', 1, 1, 'file')",
                [],
            )
            .expect("decks");
        drop(writer);
        let path = dir.join("mymtgo.sqlite");
        let sql = format!(
            "SELECT mtgo_id FROM decks d WHERE {} ORDER BY mtgo_id",
            limited_deck_sql("d")
        );
        let reader = crate::open_reader(&path).expect("reader");
        let console = crate::console::open_console(&path).expect("console");
        for conn in [&reader, &console] {
            let ids: Vec<String> = conn
                .prepare(&sql)
                .expect("prepare")
                .query_map([], |row| row.get(0))
                .expect("query")
                .collect::<Result<_, _>>()
                .expect("rows");
            assert_eq!(ids, ["111"]);
            let direct: bool = conn
                .query_row(
                    "SELECT mtgo_draft_save('CFREEFORM', '2026.12.06-Qevent-D-01')",
                    [],
                    |row| row.get(0),
                )
                .expect("the function");
            assert!(direct);
        }
    }
}

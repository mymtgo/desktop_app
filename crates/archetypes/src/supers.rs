//! Archetype supers (deck styles) from the API: aggro, tempo, midrange,
//! control, combo and ramp, or none (Unclassified).

use decks::php_round;
use decks::stats::Record;
use serde::{Deserialize, Serialize};

use crate::metagame::share_of;

/// One deck style. Declaration order is the display order everywhere.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Super {
    Aggro,
    Tempo,
    Midrange,
    Control,
    Combo,
    Ramp,
}

/// The label of an archetype with no style.
pub const UNCLASSIFIED: &str = "Unclassified";

impl Super {
    /// Every style, in display order.
    pub const ALL: [Super; 6] = [
        Super::Aggro,
        Super::Tempo,
        Super::Midrange,
        Super::Control,
        Super::Combo,
        Super::Ramp,
    ];

    /// The style of an API key (`ramp`); none for anything else.
    pub fn parse(key: &str) -> Option<Super> {
        match key {
            "aggro" => Some(Super::Aggro),
            "tempo" => Some(Super::Tempo),
            "midrange" => Some(Super::Midrange),
            "control" => Some(Super::Control),
            "combo" => Some(Super::Combo),
            "ramp" => Some(Super::Ramp),
            _ => None,
        }
    }

    /// The API key and database value (`ramp`).
    pub fn key(self) -> &'static str {
        match self {
            Super::Aggro => "aggro",
            Super::Tempo => "tempo",
            Super::Midrange => "midrange",
            Super::Control => "control",
            Super::Combo => "combo",
            Super::Ramp => "ramp",
        }
    }

    /// The label shown to the player (`Ramp`).
    pub fn label(self) -> &'static str {
        match self {
            Super::Aggro => "Aggro",
            Super::Tempo => "Tempo",
            Super::Midrange => "Midrange",
            Super::Control => "Control",
            Super::Combo => "Combo",
            Super::Ramp => "Ramp",
        }
    }
}

/// The label of a style, `Unclassified` for none.
pub fn style_label(style: Option<Super>) -> &'static str {
    match style {
        Some(style) => style.label(),
        None => UNCLASSIFIED,
    }
}

/// One style's share of a window's matches.
#[derive(Debug, Clone, PartialEq)]
pub struct StyleShare {
    /// `None` is Unclassified.
    pub style: Option<Super>,
    pub matches: u32,
    /// Percent of the window's matches, one decimal.
    pub share: f64,
    /// Points against the previous window, one decimal; `None` without a
    /// previous window or when it had no matches.
    pub change: Option<f64>,
}

/// Matches per style in a list of `(style, matches)` rows (the same style
/// may repeat); `None` is Unclassified.
fn matches_of(rows: &[(Option<Super>, u32)], style: Option<Super>) -> u32 {
    let mut total = 0;
    for (one, matches) in rows {
        if *one == style {
            total += matches;
        }
    }
    total
}

/// The styles of a window with their shares and changes. Order is
/// `Super::ALL` then Unclassified; a style with no matches is left out.
pub fn style_shares(
    current: &[(Option<Super>, u32)],
    previous: Option<&[(Option<Super>, u32)]>,
) -> Vec<StyleShare> {
    let total: u32 = current.iter().map(|(_, matches)| matches).sum();
    let previous_total: u32 = previous
        .map(|rows| rows.iter().map(|(_, matches)| matches).sum())
        .unwrap_or(0);
    let mut order: Vec<Option<Super>> = Super::ALL.iter().map(|style| Some(*style)).collect();
    order.push(None);
    let mut out = Vec::new();
    for style in order {
        let matches = matches_of(current, style);
        if matches == 0 {
            continue;
        }
        let share = share_of(matches, total);
        let change = match previous {
            Some(rows) if previous_total > 0 => {
                let before = share_of(matches_of(rows, style), previous_total);
                Some(php_round(share - before, 1))
            }
            _ => None,
        };
        out.push(StyleShare {
            style,
            matches,
            share,
            change,
        });
    }
    out
}

/// One style's matches against it: the record of the opponent archetypes
/// of that style added up.
#[derive(Debug, Clone, PartialEq)]
pub struct StyleRecord {
    /// `None` is Unclassified.
    pub style: Option<Super>,
    pub record: Record,
}

/// A style's wins, losses and draws summed over `(style, record)` rows
/// (the same style may repeat).
fn record_of(rows: &[(Option<Super>, Record)], style: Option<Super>) -> Record {
    let (mut wins, mut losses, mut draws) = (0, 0, 0);
    for (one, record) in rows {
        if *one == style {
            wins += record.wins;
            losses += record.losses;
            draws += record.draws;
        }
    }
    Record::from_counts(wins, losses, draws)
}

/// Results by style. Order is `Super::ALL` then Unclassified; a style with
/// no matches is left out, and fewer than two styles gives nothing (one
/// style tells the player nothing).
pub fn style_records(rows: &[(Option<Super>, Record)]) -> Vec<StyleRecord> {
    let mut order: Vec<Option<Super>> = Super::ALL.iter().map(|style| Some(*style)).collect();
    order.push(None);
    let mut out = Vec::new();
    for style in order {
        let record = record_of(rows, style);
        if record.total == 0 {
            continue;
        }
        out.push(StyleRecord { style, record });
    }
    if out.len() < 2 {
        return Vec::new();
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_reads_each_key() {
        for (key, style) in [
            ("aggro", Super::Aggro),
            ("tempo", Super::Tempo),
            ("midrange", Super::Midrange),
            ("control", Super::Control),
            ("combo", Super::Combo),
            ("ramp", Super::Ramp),
        ] {
            assert_eq!(Super::parse(key), Some(style));
        }
    }

    #[test]
    fn parse_refuses_others() {
        for key in ["Aggro", "", "tribal", " ramp"] {
            assert_eq!(Super::parse(key), None, "{key:?}");
        }
    }

    #[test]
    fn all_is_in_display_order() {
        let keys: Vec<&str> = Super::ALL.iter().map(|s| s.key()).collect();
        assert_eq!(
            keys,
            ["aggro", "tempo", "midrange", "control", "combo", "ramp"]
        );
        let mut sorted = Super::ALL;
        sorted.sort();
        assert_eq!(sorted, Super::ALL);
    }

    #[test]
    fn labels_and_keys_agree() {
        for style in Super::ALL {
            assert_eq!(style.label().to_lowercase(), style.key());
            assert_eq!(style_label(Some(style)), style.label());
        }
        assert_eq!(style_label(None), "Unclassified");
        assert_eq!(UNCLASSIFIED, "Unclassified");
    }

    #[test]
    fn shares_sum_to_the_total() {
        let rows = style_shares(
            &[(Some(Super::Aggro), 3), (None, 1), (Some(Super::Aggro), 2)],
            None,
        );
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].style, Some(Super::Aggro));
        assert_eq!(rows[0].matches, 5);
        assert_eq!(rows[0].share, 83.3);
        assert_eq!(rows[1].style, None);
        assert_eq!(rows[1].matches, 1);
        assert_eq!(rows[1].share, 16.7);
    }

    #[test]
    fn change_against_previous() {
        let now = [(Some(Super::Aggro), 5), (Some(Super::Ramp), 5)];
        let before = [(Some(Super::Aggro), 4), (Some(Super::Control), 6)];
        let rows = style_shares(&now, Some(&before));
        assert_eq!(rows[0].style, Some(Super::Aggro));
        assert_eq!(rows[0].change, Some(10.0));
        // Ramp is new to the window: its share is its change.
        assert_eq!(rows[1].style, Some(Super::Ramp));
        assert_eq!(rows[1].change, Some(50.0));
    }

    #[test]
    fn no_previous_gives_no_change() {
        let now = [(Some(Super::Aggro), 5)];
        assert_eq!(style_shares(&now, None)[0].change, None);
        let empty: [(Option<Super>, u32); 1] = [(Some(Super::Aggro), 0)];
        assert_eq!(style_shares(&now, Some(&empty))[0].change, None);
        assert_eq!(style_shares(&now, Some(&[]))[0].change, None);
    }

    #[test]
    fn empty_styles_are_left_out() {
        let rows = style_shares(&[(Some(Super::Tempo), 0), (Some(Super::Combo), 2)], None);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].style, Some(Super::Combo));
        assert!(style_shares(&[], None).is_empty());
    }

    #[test]
    fn order_is_fixed() {
        let rows = style_shares(
            &[
                (None, 1),
                (Some(Super::Ramp), 1),
                (Some(Super::Midrange), 1),
                (Some(Super::Aggro), 1),
            ],
            None,
        );
        let styles: Vec<Option<Super>> = rows.iter().map(|row| row.style).collect();
        assert_eq!(
            styles,
            [
                Some(Super::Aggro),
                Some(Super::Midrange),
                Some(Super::Ramp),
                None
            ]
        );
    }

    #[test]
    fn records_sum_per_style_with_draws() {
        let rows = vec![
            (Some(Super::Aggro), Record::from_counts(2, 1, 0)),
            (Some(Super::Aggro), Record::from_counts(1, 1, 1)),
            (Some(Super::Control), Record::from_counts(1, 0, 0)),
        ];
        let records = style_records(&rows);
        assert_eq!(records.len(), 2);
        assert_eq!(records[0].style, Some(Super::Aggro));
        assert_eq!(records[0].record, Record::from_counts(3, 2, 1));
        assert_eq!(records[0].record.total, 6);
    }

    #[test]
    fn fewer_than_two_styles_gives_none() {
        let one = vec![(Some(Super::Aggro), Record::from_counts(2, 1, 0))];
        assert!(style_records(&one).is_empty());
        let empty_second = vec![
            (Some(Super::Aggro), Record::from_counts(2, 1, 0)),
            (Some(Super::Ramp), Record::from_counts(0, 0, 0)),
        ];
        assert!(style_records(&empty_second).is_empty());
        assert!(style_records(&[]).is_empty());
    }

    #[test]
    fn null_style_is_unclassified_last() {
        let rows = vec![
            (None, Record::from_counts(1, 0, 0)),
            (Some(Super::Ramp), Record::from_counts(0, 1, 0)),
            (Some(Super::Aggro), Record::from_counts(1, 1, 0)),
        ];
        let styles: Vec<Option<Super>> = style_records(&rows).iter().map(|r| r.style).collect();
        assert_eq!(styles, vec![Some(Super::Aggro), Some(Super::Ramp), None]);
    }
}

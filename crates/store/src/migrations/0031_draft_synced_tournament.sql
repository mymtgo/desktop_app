-- A draft run pulled from another device (draft sync spec section C): the
-- tournament its bundle links the draft to (`draft_run.tournament`) and the
-- event's name the sender's log gave it, kept so the league sync's refold
-- links the draft again (`write_draft_tournaments` clears every link the
-- fold did not make) and names it as the log would. Set only on a pulled
-- draft, and cleared when the bundle has no tournament or was removed. No
-- backfill.
ALTER TABLE drafts ADD COLUMN synced_tournament_event_id INTEGER;
ALTER TABLE drafts ADD COLUMN synced_tournament_name TEXT;

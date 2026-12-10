-- Archetype styles ("supers"): the server's label for a downloaded archetype
-- (aggro, tempo, midrange, control, combo or ramp), NULL when unclassified.
-- Written from the definitions check to downloaded rows only; it is not part
-- of a definition and never changes definition_version. No backfill.
ALTER TABLE archetypes ADD COLUMN super TEXT
    CHECK (super IS NULL OR super IN ('aggro', 'tempo', 'midrange', 'control', 'combo', 'ramp'));

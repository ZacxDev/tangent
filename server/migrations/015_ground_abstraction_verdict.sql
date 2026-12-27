-- Grounding §3 rule 1 (claudedocs/grounding-design.md): an abstraction MAY state no verdict (one with no
-- evidence check has none, as the game's original schema allowed). Fiction still has none; fact and
-- convention still need one. 013's unnamed CHECK ((kind = 'fiction') = (verdict IS NULL)) is replaced by
-- two named ones; it is found by its definition, so its generated name does not matter.
DO $$
DECLARE c text;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'rh.ground_claims'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) LIKE '%kind = ''fiction''%verdict IS NULL%'
  LOOP
    EXECUTE format('ALTER TABLE rh.ground_claims DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE rh.ground_claims
  ADD CONSTRAINT ground_claims_fiction_no_verdict CHECK (kind <> 'fiction' OR verdict IS NULL),
  ADD CONSTRAINT ground_claims_fact_convention_verdict CHECK (kind NOT IN ('fact', 'convention') OR verdict IS NOT NULL);

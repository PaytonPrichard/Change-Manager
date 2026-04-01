-- Add prompt versioning and generation metadata to AI output tables

ALTER TABLE persona_impacts
  ADD COLUMN prompt_version text,
  ADD COLUMN generation_metadata jsonb;

ALTER TABLE communications
  ADD COLUMN prompt_version text,
  ADD COLUMN generation_metadata jsonb;

-- Store the change analysis output on the project for later retrieval (exports, etc.)

ALTER TABLE projects
  ADD COLUMN change_analysis_data jsonb;

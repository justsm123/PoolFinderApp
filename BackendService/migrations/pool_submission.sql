ALTER TABLE directory_pools
    ADD submitted_by BIGINT NULL, ADD submitter_name VARCHAR(120) NULL,
    ADD submitter_email VARCHAR(254) NULL, ADD submitter_phone VARCHAR(40) NULL,
    ADD submitter_role VARCHAR(40) NULL, ADD submitted_at DATETIME(6) NULL,
    ADD published_at DATETIME(6) NULL,
    ADD FOREIGN KEY (submitted_by) REFERENCES pool_accounts(id) ON DELETE SET NULL,
    ADD INDEX submission_history (submitted_by,submitted_at);

CREATE TABLE IF NOT EXISTS directory_pools (
    pool_id VARCHAR(100) PRIMARY KEY,
    position_index INT NOT NULL,
    listing JSON NOT NULL,
    status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    rejection_reason VARCHAR(500) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    reviewed_by BIGINT UNSIGNED NULL,
    submitted_by BIGINT NULL,
    submitter_name VARCHAR(120) NULL,
    submitter_email VARCHAR(254) NULL,
    submitter_phone VARCHAR(40) NULL,
    submitter_role VARCHAR(40) NULL,
    submitted_at DATETIME(6) NULL,
    published_at DATETIME(6) NULL,
    FOREIGN KEY (submitted_by) REFERENCES pool_accounts(id) ON DELETE SET NULL,
    INDEX submission_history (submitted_by,submitted_at),
    FOREIGN KEY (reviewed_by) REFERENCES admins(id),
    INDEX listing_status (status, position_index)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS removed_pool_ids (
    pool_id VARCHAR(100) PRIMARY KEY
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS directory_version (
    id TINYINT PRIMARY KEY,
    revision BIGINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

INSERT IGNORE INTO directory_version (id) VALUES (1);

CREATE TABLE IF NOT EXISTS pool_accounts (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NULL,
    is_admin TINYINT NOT NULL DEFAULT 0 CHECK (is_admin IN (0,1)),
    preferences JSON NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS member_sessions (
    digest BINARY(32) PRIMARY KEY,
    account_id BIGINT NOT NULL,
    expires DATETIME NOT NULL,
    INDEX (expires),
    FOREIGN KEY (account_id) REFERENCES pool_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_resets (
    digest BINARY(32) PRIMARY KEY,
    account_id BIGINT NOT NULL,
    expires DATETIME NOT NULL,
    INDEX (expires),
    FOREIGN KEY (account_id) REFERENCES pool_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

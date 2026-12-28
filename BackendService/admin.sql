CREATE TABLE IF NOT EXISTS admins (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id BIGINT UNIQUE,
    FOREIGN KEY (account_id) REFERENCES pool_accounts(id),
    email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL UNIQUE,
    password_hash VARCHAR(255) CHARACTER SET ascii NOT NULL,
    role ENUM('admin','disabled') NOT NULL DEFAULT 'disabled',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_sessions (
    digest BINARY(32) PRIMARY KEY,
    admin_id BIGINT UNSIGNED NOT NULL,
    expires DATETIME NOT NULL,
    last_seen DATETIME NOT NULL,
    INDEX (expires),
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_login_limits (
    bucket BINARY(32) PRIMARY KEY,
    hits INT UNSIGNED NOT NULL,
    expires DATETIME NOT NULL,
    INDEX (expires)
) ENGINE=InnoDB;

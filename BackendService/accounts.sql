CREATE TABLE IF NOT EXISTS contact_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL,
    message TEXT NOT NULL,
    category VARCHAR(32) NOT NULL,
    status VARCHAR(20) DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    name VARCHAR(100),
    subject VARCHAR(160),
    related VARCHAR(500)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS directory_visits (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    page VARCHAR(110) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    visited_at DATETIME NOT NULL,
    INDEX (visited_at)
) ENGINE=InnoDB;

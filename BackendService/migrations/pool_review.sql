ALTER TABLE directory_pools
    ADD status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved',
    ADD rejection_reason VARCHAR(500) NULL,
    ADD created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ADD updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD reviewed_by BIGINT UNSIGNED NULL,
    ADD FOREIGN KEY (reviewed_by) REFERENCES admins(id),
    ADD INDEX listing_status (status, position_index);

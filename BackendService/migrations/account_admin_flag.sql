ALTER TABLE pool_accounts ADD is_admin TINYINT NOT NULL
    DEFAULT 0 CHECK (is_admin IN (0,1));

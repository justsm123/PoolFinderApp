ALTER TABLE admins ADD account_id BIGINT UNIQUE,
    ADD FOREIGN KEY (account_id) REFERENCES pool_accounts(id);

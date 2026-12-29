"""Provision one admin interactively. No secrets in command history."""
import sys
import warnings
from contextlib import closing
from getpass import GetPassWarning, getpass

import mysql.connector

from accounts import connect
from members import init_members
from admin import hasher, init_admin, insert_account, normalize_email


def provision(email, password):
    if not normalize_email(email) or not 15 <= len(password) <= 128 or not password.strip():
        raise ValueError('Invalid account details.')
    email = normalize_email(email)
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        init_members(cursor)
        init_admin(cursor)
        account_id = insert_account(cursor, email, hasher.hash(password))
        cursor.execute("""INSERT INTO admins (email,password_hash,role,account_id)
            VALUES (%s,'!','admin',%s)""", (email, account_id))
        db.commit()


def main():
    if not sys.stdin.isatty():
        raise SystemExit('Run from an interactive terminal.')
    warnings.simplefilter('error', GetPassWarning)
    email = normalize_email(input('Admin email: '))
    if not email:
        raise SystemExit('Enter a valid email.')
    password = getpass('New password (15–128 characters): ')
    if not 15 <= len(password) <= 128 or not password.strip():
        raise SystemExit('Use 15–128 characters.')
    if password != getpass('Confirm password: '):
        raise SystemExit('Passwords did not match.')
    try:
        provision(email, password)
    except mysql.connector.IntegrityError:
        raise SystemExit('Account already exists. No changes made.') from None
    print('Account created. Set pool_accounts.is_admin=1 directly in MySQL before admin login.')


if __name__ == '__main__':
    main()

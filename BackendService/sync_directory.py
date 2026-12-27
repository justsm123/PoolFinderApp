"""Preview or apply a directory refresh after building the source snapshot."""
import argparse
from contextlib import closing

from accounts import connect, sync_directory


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true', help='commit inserts and updates')
    args = parser.parse_args()
    with closing(connect()) as db, closing(db.cursor()) as cursor:
        added, changed, retained = sync_directory(cursor, apply=args.apply)
        if args.apply:
            db.commit()
    mode = 'Applied' if args.apply else 'Preview'
    print(f'{mode}: {added} inserts, {changed} updates, {retained} database-only rows retained')


if __name__ == '__main__':
    main()

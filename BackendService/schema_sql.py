"""Execute local schema scripts containing simple semicolon-delimited statements."""
from pathlib import Path


def run_sql(cursor, filename):
    script = Path(__file__).parent / filename
    for statement in script.read_text(encoding='utf-8').split(';'):
        if statement.strip():
            cursor.execute(statement)

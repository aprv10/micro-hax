import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

ROOT = Path(__file__).resolve().parents[2]


class Database:
    def __init__(self, url=None, path=None):
        self.url = os.getenv("DATABASE_URL", "") if url is None else url
        self.path = path or os.getenv("FORMATION_DB_PATH") or ROOT / "formation.sqlite3"

    @contextmanager
    def session(self, write=False):
        if self.url:
            with psycopg.connect(self.url, row_factory=dict_row) as connection:
                if not write:
                    connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
                yield Session(connection, postgres=True)
            return
        connection = sqlite3.connect(self.path, timeout=5)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        try:
            connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield Session(connection, postgres=False)
            connection.commit()
        except BaseException:
            connection.rollback()
            raise
        finally:
            connection.close()

    def migrate(self):
        migrations = ROOT / "database" / "migrations"
        if self.url:
            with self.session(write=True) as db:
                db.run("SELECT pg_advisory_xact_lock(104026)")
                db.run("CREATE TABLE IF NOT EXISTS formation_migrations (name TEXT PRIMARY KEY)")
                db.run("ALTER TABLE formation_migrations ENABLE ROW LEVEL SECURITY")
                applied = {row["name"] for row in db.all("SELECT name FROM formation_migrations")}
                for migration in sorted(migrations.glob("*.sql")):
                    if migration.name not in applied:
                        db.connection.execute(migration.read_text(encoding="utf-8"))
                        db.run("INSERT INTO formation_migrations VALUES (?)", (migration.name,))
        else:
            with closing(sqlite3.connect(self.path, timeout=5, autocommit=True)) as connection:
                connection.execute("PRAGMA journal_mode = WAL")
                connection.execute("PRAGMA foreign_keys = ON")
                connection.execute("BEGIN IMMEDIATE")
                try:
                    connection.execute("CREATE TABLE IF NOT EXISTS formation_migrations (name TEXT PRIMARY KEY)")
                    applied = {row[0] for row in connection.execute("SELECT name FROM formation_migrations")}
                    for migration in sorted(migrations.glob("*.sql")):
                        if migration.name not in applied and not migration.name.endswith("_postgres.sql"):
                            connection.executescript(migration.read_text(encoding="utf-8"))
                            connection.execute("INSERT INTO formation_migrations VALUES (?)", (migration.name,))
                    connection.execute("COMMIT")
                except BaseException:
                    if connection.in_transaction:
                        connection.execute("ROLLBACK")
                    raise


class Session:
    def __init__(self, connection, postgres):
        self.connection = connection
        self.postgres = postgres

    def run(self, sql, args=()):
        return self.connection.execute(sql.replace("?", "%s") if self.postgres else sql, args)

    def one(self, sql, args=()):
        row = self.run(sql, args).fetchone()
        return dict(row) if row is not None else None

    def all(self, sql, args=()):
        return [dict(row) for row in self.run(sql, args).fetchall()]

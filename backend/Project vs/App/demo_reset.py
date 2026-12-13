"""Create or replace only the dedicated local demo database."""
import argparse
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
MARK = 0x544D4434


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=["RESET-DEMO"])
    parser.parse_args()
    if os.getenv("APP_ENV") != "development" or not os.getenv("DEMO_USER_PASSWORD"):
        parser.error("Set APP_ENV=development and DEMO_USER_PASSWORD explicitly")
    target = ROOT / "travelmatch.demo.db"
    if target.is_symlink() or any(Path(str(target) + s).exists() for s in ("-wal", "-shm", "-journal")):
        parser.error("Unsafe or busy demo file")
    if target.exists():
        db = sqlite3.connect(target.as_uri() + "?mode=ro", uri=True)
        try:
            if db.execute("PRAGMA application_id").fetchone()[0] != MARK:
                parser.error("Refusing to overwrite an unmarked database")
        finally:
            db.close()
    with TemporaryDirectory(dir=ROOT) as folder:
        fresh = Path(folder) / "new.db"
        env = dict(os.environ, DATABASE_URL="sqlite:///" + fresh.as_posix())
        for args in (["alembic", "upgrade", "head"], ["App.seed_auth"]):
            subprocess.run([sys.executable, "-m", *args], cwd=ROOT, env=env, check=True)
        db = sqlite3.connect(fresh)
        try:
            if db.execute("PRAGMA foreign_key_check").fetchone():
                parser.error("Invalid foreign keys")
            db.execute(f"PRAGMA application_id={MARK}")
        finally:
            db.close()
        fresh.replace(target)
    print("Ready: travelmatch.demo.db")


if __name__ == "__main__":
    main()

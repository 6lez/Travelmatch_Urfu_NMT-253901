import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
from uuid import uuid4


def test_demo_reset(tmp_path):
    root = Path(__file__).resolve().parents[1]
    for name in ("App", "alembic"):
        shutil.copytree(root / name, tmp_path / name, ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copyfile(root / "alembic.ini", tmp_path / "alembic.ini")
    target = tmp_path / "travelmatch.demo.db"
    env = dict(os.environ, APP_ENV="development", DEMO_USER_PASSWORD=uuid4().hex,
               DATABASE_URL="sqlite:///./travelmatch.demo.db")
    def run(*args, **changes):
        return subprocess.run([sys.executable, "-m", *args], cwd=tmp_path,
                              env={**env, **changes}).returncode
    reset = ("App.demo_reset", "--confirm", "RESET-DEMO")
    assert run("App.demo_reset") != 0
    assert run(*reset, APP_ENV="production") != 0
    assert not target.exists()
    target.touch()
    assert run(*reset) != 0 and target.stat().st_size == 0
    target.unlink()
    assert run(*reset) == 0
    def counts():
        db = sqlite3.connect(target)
        try:
            assert not db.execute("PRAGMA foreign_key_check").fetchall()
            assert len(db.execute("PRAGMA foreign_key_list('Запроспоездки')").fetchall()) >= 3
            return [db.execute(f'SELECT count(*) FROM "{table}"').fetchone()[0]
                    for table in ("users", "Предложение", "Запроспоездки", "Вариантыпоездки", "Заявка")]
        finally:
            db.close()
    expected = counts()
    assert expected[:3] == [6, 17, 2] and expected[3] >= 3 and expected[4] == 2
    assert run("App.seed_auth") == 0 and counts() == expected
    db = sqlite3.connect(target)
    db.execute("DELETE FROM Заявка")
    db.commit()
    db.close()
    assert run(*reset) == 0 and counts() == expected

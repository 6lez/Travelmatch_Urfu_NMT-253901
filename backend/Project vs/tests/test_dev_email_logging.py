import io
import logging
from importlib import reload

from App import auth, errors, main
from test_api import env


def test_dev_links_reach_console_and_file_without_duplicates(env, monkeypatch, tmp_path):
    client, _factory = env
    main.api.dependency_overrides.clear()
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("DEV_EMAIL_MODE", "log")
    stream = io.StringIO()
    logger = logging.getLogger("travelmatch")
    console = next(h for h in logger.handlers if getattr(h, "_travelmatch_console", False))
    old_stream = console.stream
    console.setStream(stream)
    file_handler = logging.FileHandler(tmp_path / "dev.log", encoding="utf-8")
    file_handler.setFormatter(console.formatter)
    logger.addHandler(file_handler)
    try:
        before = len(logger.handlers)
        reload(errors)
        assert len(logger.handlers) == before
        assert not logger.propagate
        registered = client.post("/auth/register", json={"email": "dev-link@example.test", "password": "correct-horse-battery-staple", "first_name": "Test", "last_name": "User"})
        resent = client.post("/auth/resend-verification", json={"email": "dev-link@example.test"})
        forgot = client.post("/auth/forgot-password", json={"email": "dev-link@example.test"})
        assert [registered.status_code, resent.status_code, forgot.status_code] == [201, 200, 200]
        assert "token=" not in registered.text + resent.text + forgot.text
        lines = [line for line in stream.getvalue().splitlines() if "DEV_EMAIL_LINK" in line]
        assert len(lines) == 3
        assert "/verify-email?token=" in lines[0] and "/verify-email?token=" in lines[1]
        assert "/reset-password?token=" in lines[2]
        file_lines = [line for line in (tmp_path / "dev.log").read_text(encoding="utf-8").splitlines() if "DEV_EMAIL_LINK" in line]
        assert len(file_lines) == 3
        stream.seek(0)
        stream.truncate()
        monkeypatch.setenv("APP_ENV", "production")
        auth.dev_link("/auth/verify-email", "production-secret-test")
        assert "production-secret-test" not in stream.getvalue()
        assert "production-secret-test" not in (tmp_path / "dev.log").read_text(encoding="utf-8")
    finally:
        logger.removeHandler(file_handler)
        file_handler.close()
        console.setStream(old_stream)

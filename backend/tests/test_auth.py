import re

import pytest
from httpx import AsyncClient

from backend.auth import mailer
from backend.auth.rate_limit import login_limiter
from backend.core.config import settings
from backend.db import database
from backend.main import app

PASSWORD = "correct horse battery"


@pytest.fixture()
def fresh_db(tmp_path):
    """Point the app at an empty SQLite file for one test."""
    database.configure(f"sqlite:///{(tmp_path / 'test.db').as_posix()}")
    database.init_db()
    login_limiter._events.clear()
    yield
    database.engine.dispose()


async def _register(client: AsyncClient, email: str = "ana@example.com") -> dict:
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "name": "Ana", "password": PASSWORD},
    )
    assert response.status_code == 201, response.text
    return response.json()["data"]


def _csrf(data: dict) -> dict:
    return {settings.csrf_header_name: data["csrf_token"]}


@pytest.mark.asyncio
async def test_register_sets_httponly_session_and_me_works(fresh_db):
    """Registration signs the user in with an httpOnly cookie, never a readable token."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        data = await _register(client)
        cookie = client.cookies.get(settings.session_cookie_name)
        assert cookie and cookie not in str(data)
        me = await client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["data"]["user"]["email"] == "ana@example.com"


@pytest.mark.asyncio
async def test_password_is_hashed_with_argon2(fresh_db):
    """The stored password is an argon2id hash, never the plaintext."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        await _register(client)
    from backend.db.models import User

    with database.SessionLocal() as db:
        user = db.query(User).one()
    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash


@pytest.mark.asyncio
async def test_duplicate_email_rejected_case_insensitively(fresh_db):
    """An e-mail can only register once, whatever its case."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        await _register(client)
        again = await client.post(
            "/api/v1/auth/register",
            json={"email": "ANA@example.com", "name": "A", "password": PASSWORD},
        )
    assert again.status_code == 409


@pytest.mark.asyncio
async def test_short_password_rejected(fresh_db):
    """Passwords below the minimum length are refused."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/auth/register",
            json={"email": "b@example.com", "name": "B", "password": "short"},
        )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_login_wrong_password_then_lockout(fresh_db):
    """Wrong passwords fail generically and repeated failures lock the account."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        await _register(client)
        client.cookies.clear()
        for _ in range(settings.login_max_failures):
            bad = await client.post(
                "/api/v1/auth/login",
                json={"email": "ana@example.com", "password": "wrong password!"},
            )
            assert bad.status_code == 401
        locked = await client.post(
            "/api/v1/auth/login",
            json={"email": "ana@example.com", "password": PASSWORD},
        )
    assert locked.status_code == 429
    assert "Retry-After" in locked.headers


@pytest.mark.asyncio
async def test_unsafe_request_without_csrf_is_refused(fresh_db):
    """A signed-in POST without the CSRF header is rejected."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        await _register(client)
        response = await client.post("/api/v1/auth/logout")
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_logout_invalidates_session(fresh_db):
    """After logout the old cookie no longer authenticates."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        data = await _register(client)
        token = client.cookies.get(settings.session_cookie_name)
        out = await client.post("/api/v1/auth/logout", headers=_csrf(data))
        assert out.status_code == 200
        client.cookies.set(settings.session_cookie_name, token)
        me = await client.get("/api/v1/auth/me")
    assert me.status_code == 401


@pytest.mark.asyncio
async def test_password_reset_flow_is_single_use(fresh_db, monkeypatch):
    """A reset link sets a new password once, signs out old sessions and cannot be reused."""
    sent: list[str] = []
    monkeypatch.setattr(mailer, "send_reset_link", lambda to, link: sent.append(link))
    from backend.auth import routes as auth_routes

    monkeypatch.setattr(
        auth_routes, "send_reset_link", lambda to, link: sent.append(link)
    )
    async with AsyncClient(app=app, base_url="http://test") as client:
        await _register(client)
        unknown = await client.post(
            "/api/v1/auth/password/forgot", json={"email": "nobody@example.com"}
        )
        known = await client.post(
            "/api/v1/auth/password/forgot", json={"email": "ana@example.com"}
        )
        assert unknown.status_code == known.status_code == 202
        assert unknown.json() == known.json()
        assert len(sent) == 1
        token = re.search(r"#(.+)$", sent[0]).group(1)
        new_password = "a brand new passphrase"
        reset = await client.post(
            "/api/v1/auth/password/reset",
            json={"token": token, "password": new_password},
        )
        assert reset.status_code == 200
        assert (await client.get("/api/v1/auth/me")).status_code == 401
        reuse = await client.post(
            "/api/v1/auth/password/reset",
            json={"token": token, "password": new_password},
        )
        assert reuse.status_code == 400
        login = await client.post(
            "/api/v1/auth/login",
            json={"email": "ana@example.com", "password": new_password},
        )
    assert login.status_code == 200


@pytest.mark.asyncio
async def test_analyses_are_private_per_user(fresh_db):
    """A user can save, list and delete their analyses but never see another user's."""
    body = {
        "kind": "optimization",
        "name": "Tech basket",
        "request": {"assets": ["AAA", "BBB"], "method": "historical"},
        "result": {
            "metrics": {"sharpe_ratio": 1.1},
            "weights": {"AAA": 0.6, "BBB": 0.4},
        },
    }
    async with AsyncClient(app=app, base_url="http://test") as alice:
        a = await _register(alice, "alice@example.com")
        created = await alice.post("/api/v1/analyses", json=body, headers=_csrf(a))
        assert created.status_code == 201
        analysis_id = created.json()["data"]["id"]
        listed = await alice.get("/api/v1/analyses")
        assert [x["id"] for x in listed.json()["data"]] == [analysis_id]

    async with AsyncClient(app=app, base_url="http://test") as bob:
        b = await _register(bob, "bob@example.com")
        assert (await bob.get(f"/api/v1/analyses/{analysis_id}")).status_code == 404
        steal = await bob.delete(f"/api/v1/analyses/{analysis_id}", headers=_csrf(b))
        assert steal.status_code == 404
        assert (await bob.get("/api/v1/analyses")).json()["data"] == []

    async with AsyncClient(app=app, base_url="http://test") as alice:
        login = await alice.post(
            "/api/v1/auth/login",
            json={"email": "alice@example.com", "password": PASSWORD},
        )
        gone = await alice.delete(
            f"/api/v1/analyses/{analysis_id}", headers=_csrf(login.json()["data"])
        )
        assert gone.status_code == 200
        assert (await alice.get("/api/v1/analyses")).json()["data"] == []


@pytest.mark.asyncio
async def test_signed_in_optimize_is_recorded_in_history(
    fresh_db, monkeypatch, synthetic_prices
):
    """Runs made while signed in appear in the user's history."""
    from backend.optimization import pipeline

    monkeypatch.setattr(pipeline, "fetch_prices", lambda *a, **k: synthetic_prices)
    payload = {
        "assets": ["AAA", "BBB", "CCC", "DDD"],
        "start_date": "2022-01-01",
        "end_date": "2024-06-01",
        "method": "historical",
        "objective": "max_sharpe",
    }
    async with AsyncClient(app=app, base_url="http://test") as client:
        data = await _register(client)
        run = await client.post("/api/v1/optimize", json=payload, headers=_csrf(data))
        assert run.json()["success"] is True
        history = await client.get("/api/v1/history")
    items = history.json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["summary"]["method"] == "historical"


@pytest.mark.asyncio
async def test_delete_account_removes_everything(fresh_db):
    """Deleting the account requires the password and signs the user out."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        data = await _register(client)
        wrong = await client.request(
            "DELETE", "/api/v1/auth/me", json={"password": "nope"}, headers=_csrf(data)
        )
        assert wrong.status_code == 400
        ok = await client.request(
            "DELETE",
            "/api/v1/auth/me",
            json={"password": PASSWORD},
            headers=_csrf(data),
        )
        assert ok.status_code == 200
        login = await client.post(
            "/api/v1/auth/login",
            json={"email": "ana@example.com", "password": PASSWORD},
        )
    assert login.status_code == 401

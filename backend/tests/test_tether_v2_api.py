"""Backend API tests for Tether v2 - auth, calibration, match, chat, freedom, photos, social."""
import os
import io
import pytest
import requests
import uuid

BASE_URL = os.environ['REACT_APP_BACKEND_URL'].rstrip('/')
API = f"{BASE_URL}/api"


def _new_email():
    return f"test_{uuid.uuid4().hex[:10]}@tether.test"


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def auth_user(client):
    """Register a new user and return (session-with-cookies, user_dict, access_token)."""
    email = _new_email()
    password = "Subject2026!"
    name = "TEST_Subject"
    r = client.post(f"{API}/auth/register", json={"email": email, "password": password, "name": name})
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    user = r.json()
    # Get access_token from cookies for query-param auth on photo endpoint
    access_token = r.cookies.get("access_token") or client.cookies.get("access_token")
    return {"client": client, "user": user, "email": email, "password": password, "token": access_token}


# ===== Root =====
def test_root(client):
    r = requests.get(f"{API}/")
    assert r.status_code == 200
    assert "TETHER" in r.json()["service"]


# ===== Auth =====
class TestAuth:
    def test_register_success(self, client):
        email = _new_email()
        r = client.post(f"{API}/auth/register", json={"email": email, "password": "Subject2026!", "name": "TEST_X"})
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == email.lower()
        assert data["name"] == "TEST_X"
        assert data["phase"] == "WELCOME"
        assert data["is_apex_tier"] is False
        assert "id" in data
        # cookies set
        assert "access_token" in r.cookies or r.cookies.get("access_token")

    def test_register_invalid_email(self, client):
        s = requests.Session()
        r = s.post(f"{API}/auth/register", json={"email": "notanemail", "password": "Subject2026!", "name": "X"})
        assert r.status_code == 400

    def test_register_duplicate(self, client):
        s = requests.Session()
        email = _new_email()
        r1 = s.post(f"{API}/auth/register", json={"email": email, "password": "Subject2026!", "name": "X"})
        assert r1.status_code == 200
        s2 = requests.Session()
        r2 = s2.post(f"{API}/auth/register", json={"email": email, "password": "Subject2026!", "name": "X"})
        assert r2.status_code == 400

    def test_register_short_password(self, client):
        s = requests.Session()
        r = s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "abc", "name": "X"})
        assert r.status_code == 400

    def test_login_success(self):
        s = requests.Session()
        email = _new_email()
        s.post(f"{API}/auth/register", json={"email": email, "password": "Subject2026!", "name": "X"})
        s2 = requests.Session()
        r = s2.post(f"{API}/auth/login", json={"email": email, "password": "Subject2026!"})
        assert r.status_code == 200
        assert r.json()["email"] == email.lower()
        assert s2.cookies.get("access_token")

    def test_login_wrong_password(self):
        s = requests.Session()
        email = _new_email()
        s.post(f"{API}/auth/register", json={"email": email, "password": "Subject2026!", "name": "X"})
        s2 = requests.Session()
        r = s2.post(f"{API}/auth/login", json={"email": email, "password": "WRONG_PASS"})
        assert r.status_code == 401

    def test_me_requires_auth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_authed(self, auth_user):
        s = auth_user["client"]
        r = s.get(f"{API}/auth/me")
        assert r.status_code == 200
        assert r.json()["email"] == auth_user["email"].lower()


# ===== Calibration =====
class TestCalibration:
    def test_next_question(self, auth_user):
        s = auth_user["client"]
        r = s.get(f"{API}/calibration/next-question")
        assert r.status_code == 200
        data = r.json()
        assert "id" in data
        assert "category" in data
        assert "question" in data
        assert data["question"]

    def test_submit_answer_and_list(self, auth_user):
        s = auth_user["client"]
        q = s.get(f"{API}/calibration/next-question").json()
        r = s.post(f"{API}/calibration/answer", json={
            "question_id": q["id"], "question": q["question"], "answer": "This is my honest answer."
        })
        assert r.status_code == 200
        assert r.json()["ok"] is True
        assert r.json()["answered_count"] >= 1
        # list
        r2 = s.get(f"{API}/calibration/answers")
        assert r2.status_code == 200
        items = r2.json()
        assert isinstance(items, list)
        assert any(it["question_id"] == q["id"] for it in items)

    def test_delete_answer(self, auth_user):
        s = auth_user["client"]
        q = s.get(f"{API}/calibration/next-question").json()
        s.post(f"{API}/calibration/answer", json={
            "question_id": q["id"], "question": q["question"], "answer": "to be deleted"
        })
        r = s.delete(f"{API}/calibration/answers/{q['id']}")
        assert r.status_code == 200
        items = s.get(f"{API}/calibration/answers").json()
        assert not any(it["question_id"] == q["id"] for it in items)


# ===== Match =====
class TestMatch:
    def test_assign_match(self, auth_user):
        s = auth_user["client"]
        r = s.post(f"{API}/match/assign")
        assert r.status_code == 200
        m = r.json()
        # required fields
        for k in ["designation", "compatibility_index", "age", "distance_km",
                  "likes", "dislikes", "occupation", "education", "physical",
                  "apex_volatility", "apex_rejection", "apex_conflict", "id"]:
            assert k in m, f"missing {k}"
        # user phase updated
        me = s.get(f"{API}/auth/me").json()
        assert me["phase"] == "TETHERED"
        assert me["expiration_timestamp"]

    def test_current_match(self, auth_user):
        s = auth_user["client"]
        r = s.get(f"{API}/match/current")
        assert r.status_code == 200
        assert "designation" in r.json()


# ===== Freedom paywall =====
class TestFreedom:
    def test_candidates_blurred_non_apex(self):
        s = requests.Session()
        s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": "FreeX"})
        r = s.get(f"{API}/freedom/candidates")
        assert r.status_code == 200
        data = r.json()
        assert data["is_apex_tier"] is False
        assert len(data["candidates"]) > 0
        # non-apex should hide name/occupation/physical/likes/dislikes
        for c in data["candidates"]:
            assert "name" not in c
            assert "occupation" not in c
            assert "likes" not in c
            assert c["is_unlocked"] is False

    def test_apex_upgrade_unlocks(self):
        s = requests.Session()
        s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": "ApexX"})
        r = s.post(f"{API}/billing/upgrade-apex")
        assert r.status_code == 200
        assert r.json()["is_apex_tier"] is True
        r2 = s.get(f"{API}/freedom/candidates")
        d = r2.json()
        assert d["is_apex_tier"] is True
        for c in d["candidates"]:
            assert "name" in c
            assert "occupation" in c
            assert "likes" in c


# ===== Social =====
class TestSocial:
    @pytest.mark.parametrize("plat", ["linkedin", "youtube", "instagram", "spotify", "twitter"])
    def test_social_connect_disconnect(self, plat):
        s = requests.Session()
        s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": "SocX"})
        r = s.post(f"{API}/social/connect", json={"platform": plat})
        assert r.status_code == 200
        c = r.json()
        assert c["platform"] == plat
        assert isinstance(c["insights"], list) and len(c["insights"]) > 0
        # disconnect
        r2 = s.delete(f"{API}/social/{plat}")
        assert r2.status_code == 200


# ===== Chat =====
class TestChat:
    def test_send_and_history(self):
        s = requests.Session()
        s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": "ChatX"})
        r = s.post(f"{API}/chat/send", json={"content": "Hello, System."}, timeout=60)
        if r.status_code == 503:
            pytest.skip("LLM unavailable in this environment")
        assert r.status_code == 200, f"chat send failed: {r.status_code} {r.text}"
        assert "reply" in r.json()
        assert len(r.json()["reply"]) > 0
        # history
        h = s.get(f"{API}/chat/history")
        assert h.status_code == 200
        msgs = h.json()
        assert len(msgs) >= 2
        assert msgs[0]["role"] in ("user", "assistant")
        # chronological
        for i in range(len(msgs) - 1):
            assert msgs[i]["ts"] <= msgs[i+1]["ts"]
        # clear
        c = s.delete(f"{API}/chat/history")
        assert c.status_code == 200
        h2 = s.get(f"{API}/chat/history").json()
        assert len(h2) == 0


# ===== Photos =====
class TestPhotos:
    def _png_bytes(self):
        # 1x1 png
        return bytes.fromhex(
            "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4"
            "890000000A49444154789C63000100000500010D0A2DB40000000049454E44AE426082"
        )

    def test_upload_and_delete(self):
        s = requests.Session()
        reg = s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": "PhotoX"})
        token = s.cookies.get("access_token")
        files = {"file": ("test.png", io.BytesIO(self._png_bytes()), "image/png")}
        # Don't send content-type header for multipart
        s2 = requests.Session()
        s2.cookies = s.cookies
        r = s2.post(f"{API}/photos/upload", files=files)
        if r.status_code == 503:
            pytest.skip("Object storage unavailable")
        assert r.status_code == 200, f"upload failed: {r.status_code} {r.text}"
        photo = r.json()
        assert "id" in photo
        # verify in user
        me = s.get(f"{API}/auth/me").json()
        assert any(p["id"] == photo["id"] for p in me["photos"])
        # raw fetch with query-param token
        raw = requests.get(f"{API}/photos/{photo['id']}/raw", params={"auth": token})
        assert raw.status_code == 200
        assert raw.headers.get("content-type", "").startswith("image/")
        assert len(raw.content) > 0
        # delete
        d = s.delete(f"{API}/photos/{photo['id']}")
        assert d.status_code == 200
        me2 = s.get(f"{API}/auth/me").json()
        assert not any(p["id"] == photo["id"] for p in me2["photos"])

    def test_upload_rejects_bad_mime(self):
        s = requests.Session()
        s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": "BadMime"})
        files = {"file": ("test.txt", io.BytesIO(b"hello"), "text/plain")}
        r = s.post(f"{API}/photos/upload", files=files)
        assert r.status_code == 400

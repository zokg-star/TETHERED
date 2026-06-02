"""Backend API tests for Tether v3 - new onboarding fields, face-verify, game-score, proactive, match photos."""
import os
import io
import pytest
import requests
import uuid

BASE_URL = os.environ['REACT_APP_BACKEND_URL'].rstrip('/')
API = f"{BASE_URL}/api"


def _new_email():
    return f"v3test_{uuid.uuid4().hex[:10]}@tether.test"


def _register(name="V3X"):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/register", json={"email": _new_email(), "password": "Subject2026!", "name": name})
    assert r.status_code == 200, r.text
    return s


def _png_bytes():
    return bytes.fromhex(
        "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4"
        "890000000A49444154789C63000100000500010D0A2DB40000000049454E44AE426082"
    )


# ===== New User Model fields persist =====
class TestUserModelV3:
    def test_default_v3_fields_present(self):
        s = _register("DefaultV3")
        me = s.get(f"{API}/auth/me").json()
        # New v3 fields with defaults
        assert me.get("gender") is None
        assert me.get("interested_in") is None
        assert me.get("looking_for") is None
        assert me.get("perfect_match_description") is None
        assert me.get("relationship_style") is None
        assert me.get("key_traits") == []
        assert me.get("game_scores") == {}
        ob = me.get("onboarding") or {}
        for k in ["preferences_done", "calibration_done", "games_done", "photos_done", "face_verified"]:
            assert k in ob and ob[k] is False, f"onboarding.{k} missing/wrong"

    def test_patch_me_persists_v3_fields(self):
        s = _register("PatchV3")
        payload = {
            "gender": "female",
            "interested_in": "men",
            "looking_for": "long_term",
            "perfect_match_description": "Someone calm, curious, and kind.",
            "key_traits": ["intelligent", "ambitious", "loyal"],
            "relationship_style": "equal",
            "onboarding": {
                "preferences_done": True,
                "calibration_done": False,
                "games_done": False,
                "photos_done": False,
                "face_verified": False,
            },
            "game_scores": {"reaction": 312},
        }
        r = s.patch(f"{API}/users/me", json=payload)
        assert r.status_code == 200, r.text
        # GET to verify persisted
        me = s.get(f"{API}/auth/me").json()
        assert me["gender"] == "female"
        assert me["interested_in"] == "men"
        assert me["looking_for"] == "long_term"
        assert me["perfect_match_description"] == "Someone calm, curious, and kind."
        assert me["key_traits"] == ["intelligent", "ambitious", "loyal"]
        assert me["relationship_style"] == "equal"
        assert me["onboarding"]["preferences_done"] is True
        assert me["game_scores"]["reaction"] == 312


# ===== Face verify =====
class TestFaceVerify:
    def test_face_verify_requires_photo(self):
        s = _register("FaceNo")
        r = s.post(f"{API}/onboarding/face-verify")
        assert r.status_code == 400
        assert "photo" in r.json().get("detail", "").lower()

    def test_face_verify_success_after_photo(self):
        s = _register("FaceYes")
        # upload a photo first - use separate session w/o JSON content-type
        files = {"file": ("a.png", io.BytesIO(_png_bytes()), "image/png")}
        s2 = requests.Session()
        s2.cookies = s.cookies
        up = s2.post(f"{API}/photos/upload", files=files)
        if up.status_code == 503:
            pytest.skip("Storage unavailable")
        assert up.status_code == 200, up.text
        r = s.post(f"{API}/onboarding/face-verify")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["verified"] is True
        assert 91.0 <= data["match_confidence"] <= 99.0
        # onboarding.face_verified persisted
        me = s.get(f"{API}/auth/me").json()
        assert me["onboarding"]["face_verified"] is True


# ===== Game score =====
class TestGameScore:
    def test_invalid_game_rejected(self):
        s = _register("GameBad")
        r = s.post(f"{API}/onboarding/game-score", json={"game": "tetris", "score": 100})
        assert r.status_code == 400

    def test_single_game_partial_then_all_completes(self):
        s = _register("GameOk")
        # one game -> games_done false
        r1 = s.post(f"{API}/onboarding/game-score", json={"game": "reaction", "score": 312})
        assert r1.status_code == 200
        assert r1.json()["games_done"] is False
        r2 = s.post(f"{API}/onboarding/game-score", json={"game": "memory", "score": 4})
        assert r2.status_code == 200
        assert r2.json()["games_done"] is False
        r3 = s.post(f"{API}/onboarding/game-score",
                    json={"game": "value_sort", "score": ["loyalty", "ambition", "kindness"]})
        assert r3.status_code == 200
        assert r3.json()["games_done"] is True
        # verify persisted on user
        me = s.get(f"{API}/auth/me").json()
        assert me["game_scores"]["reaction"] == 312
        assert me["game_scores"]["memory"] == 4
        assert me["game_scores"]["value_sort"] == ["loyalty", "ambition", "kindness"]
        assert me["onboarding"]["games_done"] is True


# ===== System proactive =====
class TestSystemProactive:
    def test_proactive_returns_message(self):
        s = _register("Proac")
        r = s.post(f"{API}/system/proactive", timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert "message" in data
        assert isinstance(data["message"], str)
        assert len(data["message"]) > 0


# ===== Match photos =====
class TestMatchPhotos:
    def test_match_current_returns_photos_array(self):
        s = _register("MatchPh")
        a = s.post(f"{API}/match/assign")
        assert a.status_code == 200
        m = a.json()
        assert "photos" in m
        assert isinstance(m["photos"], list)
        assert len(m["photos"]) >= 2
        for url in m["photos"]:
            assert url.startswith("http")
        # current
        r = s.get(f"{API}/match/current")
        assert r.status_code == 200
        cm = r.json()
        assert isinstance(cm.get("photos"), list)
        assert len(cm["photos"]) >= 2


# ===== Freedom photos shape =====
class TestFreedomPhotos:
    def test_non_apex_candidate_has_photo_only(self):
        s = _register("FreePh")
        r = s.get(f"{API}/freedom/candidates")
        assert r.status_code == 200
        d = r.json()
        assert d["is_apex_tier"] is False
        assert len(d["candidates"]) > 0
        for c in d["candidates"]:
            assert "photo" in c and (c["photo"] is None or c["photo"].startswith("http"))
            assert "name" not in c
            assert "photos" not in c  # full array hidden
            assert c["is_unlocked"] is False

    def test_apex_candidate_has_photos_array(self):
        s = _register("ApexPh")
        u = s.post(f"{API}/billing/upgrade-apex")
        assert u.status_code == 200
        r = s.get(f"{API}/freedom/candidates")
        d = r.json()
        assert d["is_apex_tier"] is True
        for c in d["candidates"]:
            assert "name" in c
            assert "photos" in c and isinstance(c["photos"], list)
            assert len(c["photos"]) >= 1
            assert c["is_unlocked"] is True


# ===== Chat persona context for v3 =====
class TestChatV3Persona:
    def test_chat_send_includes_new_user_fields(self):
        s = _register("ChatV3")
        # Set preferences
        s.patch(f"{API}/users/me", json={
            "gender": "male",
            "interested_in": "women",
            "looking_for": "long_term",
            "key_traits": ["loyal", "curious"],
            "perfect_match_description": "Calm and ambitious.",
            "relationship_style": "equal",
        })
        r = s.post(f"{API}/chat/send", json={"content": "Hello."}, timeout=60)
        if r.status_code == 503:
            pytest.skip("LLM unavailable")
        assert r.status_code == 200, r.text
        assert "reply" in r.json()
        assert len(r.json()["reply"]) > 0

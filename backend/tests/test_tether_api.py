"""Backend API tests for Tether app - full session lifecycle."""
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://tether-sync.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ===== Session creation =====
class TestSessionCreate:
    def test_root(self, client):
        r = client.get(f"{API}/")
        assert r.status_code == 200
        assert "TETHER" in r.json()["message"]

    def test_create_session_rejects_without_accord(self, client):
        r = client.post(f"{API}/session", json={"accord_accepted": False})
        assert r.status_code == 400

    def test_create_session_accepts_with_accord(self, client):
        r = client.post(f"{API}/session", json={"accord_accepted": True})
        assert r.status_code == 200
        data = r.json()
        assert data["accord_accepted"] is True
        assert data["system_phase"] == "IDENTITY"
        assert "id" in data
        assert data["compliance_index"] == 100


# ===== Full lifecycle with single session =====
class TestFullLifecycle:
    @pytest.fixture(scope="class")
    def session_id(self, client):
        r = client.post(f"{API}/session", json={"accord_accepted": True})
        assert r.status_code == 200
        return r.json()["id"]

    def test_get_session(self, client, session_id):
        r = client.get(f"{API}/session/{session_id}")
        assert r.status_code == 200
        assert r.json()["id"] == session_id

    def test_get_session_404(self, client):
        r = client.get(f"{API}/session/nonexistent-id-xyz")
        assert r.status_code == 404

    def test_patch_identity(self, client, session_id):
        r = client.patch(f"{API}/session/{session_id}", json={
            "legal_designation": "TEST_USER_ALPHA",
            "civil_ledger_index": "TEST-9988-77",
            "location_granted": True,
            "system_phase": "CALIBRATION",
        })
        assert r.status_code == 200
        data = r.json()
        assert data["legal_designation"] == "TEST_USER_ALPHA"
        assert data["civil_ledger_index"] == "TEST-9988-77"
        assert data["location_granted"] is True
        assert data["system_phase"] == "CALIBRATION"

    def test_patch_calibration_computes_signature(self, client, session_id):
        r = client.patch(f"{API}/session/{session_id}", json={
            "calibration_responses": [
                {"module": "M1", "trajectory": "ALPHA"},
                {"module": "M2", "trajectory": "ALPHA"},
                {"module": "M3", "trajectory": "BETA"},
                {"module": "M4", "trajectory": "ALPHA"},
            ],
        })
        assert r.status_code == 200
        data = r.json()
        # 3 ALPHA → NODE-CLASS-1
        assert data["profile_signature"] == "NODE-CLASS-1"
        assert len(data["calibration_responses"]) == 4

    def test_patch_calibration_all_beta(self, client):
        r = client.post(f"{API}/session", json={"accord_accepted": True})
        sid = r.json()["id"]
        r2 = client.patch(f"{API}/session/{sid}", json={
            "calibration_responses": [
                {"module": "M1", "trajectory": "BETA"},
                {"module": "M2", "trajectory": "BETA"},
            ],
        })
        assert r2.status_code == 200
        # 0 ALPHA → NODE-CLASS-4
        assert r2.json()["profile_signature"] == "NODE-CLASS-4"

    def test_assign_match(self, client, session_id):
        r = client.post(f"{API}/session/{session_id}/assign-match")
        assert r.status_code == 200
        data = r.json()
        assert "designation" in data
        assert "NODE-ASSIGNEE" in data["designation"]
        assert isinstance(data["compatibility_index"], float)
        assert data["apex_volatility_vector"]
        # session phase should be SYNC now
        sess = client.get(f"{API}/session/{session_id}").json()
        assert sess["system_phase"] == "SYNC"
        assert sess["assigned_match_id"] == data["id"]

    def test_get_match(self, client, session_id):
        r = client.get(f"{API}/session/{session_id}/match")
        assert r.status_code == 200
        assert "designation" in r.json()

    def test_get_match_no_assignment(self, client):
        # New session without match
        r = client.post(f"{API}/session", json={"accord_accepted": True})
        sid = r.json()["id"]
        r2 = client.get(f"{API}/session/{sid}/match")
        assert r2.status_code == 404

    def test_synchronize_sets_expiration_6h(self, client, session_id):
        from datetime import datetime, timezone, timedelta
        r = client.post(f"{API}/session/{session_id}/synchronize")
        assert r.status_code == 200
        data = r.json()
        assert data["system_phase"] == "TETHERED"
        assert data["sync_unlocked_at"]
        assert data["expiration_timestamp"]
        # verify ~6 hour delta
        exp = datetime.fromisoformat(data["expiration_timestamp"])
        unlocked = datetime.fromisoformat(data["sync_unlocked_at"])
        delta = exp - unlocked
        assert abs(delta - timedelta(hours=6)) < timedelta(seconds=5)

    def test_upgrade_apex(self, client, session_id):
        r = client.post(f"{API}/session/{session_id}/upgrade-apex")
        assert r.status_code == 200
        assert r.json()["is_apex_tier"] is True
        # verify persisted
        s = client.get(f"{API}/session/{session_id}").json()
        assert s["is_apex_tier"] is True


# ===== 404 tests on bad IDs =====
class TestNotFound:
    def test_patch_404(self, client):
        r = client.patch(f"{API}/session/nope-xyz", json={"system_phase": "X"})
        assert r.status_code == 404

    def test_assign_match_404(self, client):
        r = client.post(f"{API}/session/nope-xyz/assign-match")
        assert r.status_code == 404

    def test_synchronize_404(self, client):
        r = client.post(f"{API}/session/nope-xyz/synchronize")
        assert r.status_code == 404

    def test_upgrade_404(self, client):
        r = client.post(f"{API}/session/nope-xyz/upgrade-apex")
        assert r.status_code == 404

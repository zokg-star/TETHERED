from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import random
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Annotated
from datetime import datetime, timezone, timedelta
import uuid

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ============== MODELS ==============
class CalibrationResponse(BaseModel):
    module: str
    trajectory: str  # "ALPHA" or "BETA"


class SessionCreate(BaseModel):
    accord_accepted: bool = False


class SessionUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    system_phase: Optional[str] = None
    legal_designation: Optional[str] = None
    civil_ledger_index: Optional[str] = None
    location_granted: Optional[bool] = None
    calibration_responses: Optional[List[CalibrationResponse]] = None
    is_apex_tier: Optional[bool] = None


class Session(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    system_phase: str = "ACCORD"  # ACCORD, IDENTITY, CALIBRATION, HOLD, SYNC, TETHERED
    compliance_index: int = 100
    accord_accepted: bool = False
    legal_designation: Optional[str] = None
    civil_ledger_index: Optional[str] = None
    location_granted: bool = False
    calibration_responses: List[CalibrationResponse] = Field(default_factory=list)
    profile_signature: Optional[str] = None
    is_apex_tier: bool = False
    assigned_match_id: Optional[str] = None
    sync_unlocked_at: Optional[str] = None
    expiration_timestamp: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CounterpartMatch(BaseModel):
    id: str
    designation: str  # "NODE-ASSIGNEE: 08-X"
    compatibility_index: float  # 91.4
    stability_index: str  # "MODERATE"
    risk_level: str
    system_note: str
    profile_signature: str
    height_metric: str
    financial_generation: str
    behavioral_volatility: str
    apex_volatility_vector: str
    apex_rejection_pathway: str
    apex_conflict_forecast: str


# Mock counterpart pool - The System "assigns" one of these
MOCK_COUNTERPARTS = [
    {
        "designation": "NODE-ASSIGNEE: 08-X",
        "compatibility_index": 91.4,
        "stability_index": "MODERATE",
        "risk_level": "MODERATE",
        "system_note": "HIGH EMOTIONAL ALIGNMENT DETECTED. COMMUNICATION VOLATILITY POSSIBLE.",
        "profile_signature": "NODE-CLASS-4",
        "height_metric": "178.4 CM // STRUCTURAL BAND C",
        "financial_generation": "QUARTILE 2 // ANNUAL YIELD INDEX 0.61",
        "behavioral_volatility": "FLUX TIER B // CORRECTABLE",
        "apex_volatility_vector": "HIGH EMBEDDED CONFLICT AT MINUTE 140 // RECURSIVE WITHDRAWAL PATTERN",
        "apex_rejection_pathway": "ALPHA TRAJECTORY // 87% PROBABILITY OF DELAYED CONFRONTATION",
        "apex_conflict_forecast": "PROJECTED FRICTION POINTS: AUTONOMY (HIGH), TEMPORAL VALUE (MODERATE)",
    },
    {
        "designation": "NODE-ASSIGNEE: 12-R",
        "compatibility_index": 87.2,
        "stability_index": "STABLE",
        "risk_level": "LOW",
        "system_note": "BEHAVIORAL SYMMETRY EXCEEDS BASELINE. MINOR ATTACHMENT DEFICIT NOTED.",
        "profile_signature": "NODE-CLASS-2",
        "height_metric": "164.9 CM // STRUCTURAL BAND A",
        "financial_generation": "QUARTILE 3 // ANNUAL YIELD INDEX 0.78",
        "behavioral_volatility": "FLUX TIER A // NEGLIGIBLE",
        "apex_volatility_vector": "MODERATE DETACHMENT VECTOR // SOCIAL WITHDRAWAL AT WEEK 6",
        "apex_rejection_pathway": "BETA TRAJECTORY // 72% PROBABILITY OF INTERNALIZED CONFLICT",
        "apex_conflict_forecast": "PROJECTED FRICTION POINTS: INTIMACY DEPTH (MODERATE), COMPLIANCE (LOW)",
    },
    {
        "designation": "NODE-ASSIGNEE: 03-K",
        "compatibility_index": 94.7,
        "stability_index": "OPTIMAL",
        "risk_level": "LOW",
        "system_note": "RARE PSYCHOMETRIC RESONANCE. MAINFRAME RECOMMENDS EXTENDED TETHER.",
        "profile_signature": "NODE-CLASS-1",
        "height_metric": "171.2 CM // STRUCTURAL BAND B",
        "financial_generation": "QUARTILE 1 // ANNUAL YIELD INDEX 0.92",
        "behavioral_volatility": "FLUX TIER A // NEGLIGIBLE",
        "apex_volatility_vector": "LOW CONFLICT SURFACE // ANTICIPATED HARMONY DEVIATION < 4%",
        "apex_rejection_pathway": "ALPHA TRAJECTORY // 14% PROBABILITY OF EARLY SEVERANCE",
        "apex_conflict_forecast": "PROJECTED FRICTION POINTS: NONE SIGNIFICANT. MONITOR APPETITE FOR STIMULUS.",
    },
]


def compute_profile_signature(responses: List[CalibrationResponse]) -> str:
    alpha_count = sum(1 for r in responses if r.trajectory == "ALPHA")
    return f"NODE-CLASS-{4 - min(alpha_count, 3)}"


# ============== ROUTES ==============
@api_router.get("/")
async def root():
    return {"message": "TETHER COOPERATIVE // SYSTEM DESIGNATION 88-B"}


@api_router.post("/session", response_model=Session)
async def create_session(payload: SessionCreate):
    if not payload.accord_accepted:
        raise HTTPException(status_code=400, detail="ACCORD MUST BE ACCEPTED")
    s = Session(accord_accepted=True, system_phase="IDENTITY")
    await db.tether_sessions.insert_one(s.model_dump())
    return s


@api_router.get("/session/{session_id}", response_model=Session)
async def get_session(session_id: str):
    doc = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="SESSION NOT FOUND")
    return Session(**doc)


@api_router.patch("/session/{session_id}", response_model=Session)
async def update_session(session_id: str, payload: SessionUpdate):
    doc = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="SESSION NOT FOUND")
    update_dict = payload.model_dump(exclude_unset=True)
    if "calibration_responses" in update_dict:
        resps = [CalibrationResponse(**r) if isinstance(r, dict) else r for r in update_dict["calibration_responses"]]
        update_dict["calibration_responses"] = [r.model_dump() for r in resps]
        update_dict["profile_signature"] = compute_profile_signature(resps)
    if update_dict:
        await db.tether_sessions.update_one({"id": session_id}, {"$set": update_dict})
    fresh = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    return Session(**fresh)


@api_router.post("/session/{session_id}/assign-match", response_model=CounterpartMatch)
async def assign_match(session_id: str):
    """Simulates the 12-second HOLD calculation by assigning a high-compatibility mock counterpart."""
    doc = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="SESSION NOT FOUND")

    counterpart_data = random.choice(MOCK_COUNTERPARTS)
    counterpart = CounterpartMatch(id=str(uuid.uuid4()), **counterpart_data)

    await db.tether_matches.insert_one(counterpart.model_dump())
    await db.tether_sessions.update_one(
        {"id": session_id},
        {"$set": {"assigned_match_id": counterpart.id, "system_phase": "SYNC"}},
    )
    return counterpart


@api_router.get("/session/{session_id}/match", response_model=CounterpartMatch)
async def get_match(session_id: str):
    doc = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    if not doc or not doc.get("assigned_match_id"):
        raise HTTPException(status_code=404, detail="NO MATCH ASSIGNED")
    match_doc = await db.tether_matches.find_one({"id": doc["assigned_match_id"]}, {"_id": 0})
    if not match_doc:
        raise HTTPException(status_code=404, detail="MATCH RECORD MISSING")
    return CounterpartMatch(**match_doc)


@api_router.post("/session/{session_id}/synchronize", response_model=Session)
async def synchronize(session_id: str):
    """Triggered when user holds thumb for 3+ seconds. Simulates counterpart simultaneous touch."""
    doc = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="SESSION NOT FOUND")
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=6)
    await db.tether_sessions.update_one(
        {"id": session_id},
        {"$set": {
            "system_phase": "TETHERED",
            "sync_unlocked_at": now.isoformat(),
            "expiration_timestamp": expires.isoformat(),
        }},
    )
    fresh = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    return Session(**fresh)


@api_router.post("/session/{session_id}/upgrade-apex", response_model=Session)
async def upgrade_apex(session_id: str):
    doc = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="SESSION NOT FOUND")
    await db.tether_sessions.update_one({"id": session_id}, {"$set": {"is_apex_tier": True}})
    fresh = await db.tether_sessions.find_one({"id": session_id}, {"_id": 0})
    return Session(**fresh)


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

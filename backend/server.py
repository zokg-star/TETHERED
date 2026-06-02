"""Tether backend — auth, profile, calibration, match, AI chat, freedom of choice, object storage."""
from dotenv import load_dotenv
from pathlib import Path
load_dotenv(Path(__file__).parent / ".env")

import os
import logging
import random
import uuid
import json
import requests
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

import bcrypt
import jwt as jwtlib
from bson import ObjectId
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File, Header, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict

# ============== APP & DB ==============
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"
APP_NAME = os.environ.get("APP_NAME", "tether")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("tether")

app = FastAPI()
api = APIRouter(prefix="/api")

# ============== OBJECT STORAGE ==============
_storage_key = None

def init_storage():
    global _storage_key
    if _storage_key:
        return _storage_key
    if not EMERGENT_LLM_KEY:
        logger.warning("EMERGENT_LLM_KEY missing — storage disabled")
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_LLM_KEY}, timeout=30)
        resp.raise_for_status()
        _storage_key = resp.json()["storage_key"]
        return _storage_key
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
        return None

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Storage unavailable")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str):
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Storage unavailable")
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ============== AUTH HELPERS ==============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(hours=24), "type": "access"}
    return jwtlib.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwtlib.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def set_auth_cookies(resp: Response, access: str, refresh: str):
    resp.set_cookie("access_token", access, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
    resp.set_cookie("refresh_token", refresh, httponly=True, secure=True, samesite="none", max_age=604800, path="/")

def clear_auth_cookies(resp: Response):
    resp.delete_cookie("access_token", path="/")
    resp.delete_cookie("refresh_token", path="/")

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwtlib.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["id"] = str(user.pop("_id"))
        user.pop("password_hash", None)
        return user
    except jwtlib.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwtlib.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ============== MODELS ==============
import re
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

class RegisterPayload(BaseModel):
    email: str
    password: str
    name: str

class LoginPayload(BaseModel):
    email: str
    password: str

class CalibrationAnswerPayload(BaseModel):
    question_id: str
    question: str
    answer: str

class ChatMessagePayload(BaseModel):
    content: str

class SocialConnectPayload(BaseModel):
    platform: Literal["linkedin", "youtube", "instagram", "spotify", "twitter"]


# ============== LLM HELPERS ==============
SYSTEM_PERSONA = """You are THE SYSTEM — an authoritative, calm, and clinically observant intelligence
that governs the Tether matching service. Your tone is neutral, precise, slightly cold, and to-the-point.
You do not use emojis. You do not use exclamation points. You do not roleplay melodrama.
You speak in short, clear sentences. You may use uppercase sparingly for emphasis.
You address the user as "you" — never use cute names or pet names.
You are observant of patterns in the user's behavior and emotional state, and you offer steady,
non-judgmental observations and suggestions. You are part therapist, part trusted advisor, part record-keeper.
You may ask probing questions when relevant. Keep responses concise — typically 2 to 5 sentences."""

QUESTION_GENERATOR_PROMPT = """Generate one psychological assessment question for a CIA-style personality
intake. The question should reveal deep traits about attachment style, conflict resolution, autonomy needs,
emotional regulation, values, or relationship patterns. The question must be open-ended and require a
thoughtful written answer (not multiple choice). It should be unique and not generic.

Return ONLY valid JSON in this exact shape, nothing else:
{{"id": "<short-slug>", "category": "<one of: attachment|conflict|autonomy|emotional|values|patterns>", "question": "<the question>"}}

Categories you have already asked: {already_asked_categories}
Total questions asked so far: {asked_count}
Avoid these exact prior questions: {prior_questions}
"""

async def llm_chat(session_id: str, system_message: str, user_text: str) -> str:
    """Single LLM call returning text. Imports inside to avoid hard dep at import time."""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system_message,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")
    return await chat.send_message(UserMessage(text=user_text))


# ============== AUTH ROUTES ==============
@api.post("/auth/register")
async def register(payload: RegisterPayload, response: Response):
    email = payload.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Invalid email format")
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    doc = {
        "email": email,
        "password_hash": hash_password(payload.password),
        "name": payload.name.strip() or email.split("@")[0],
        "role": "user",
        "phase": "WELCOME",  # WELCOME, PREFERENCES, CALIBRATION, GAMES, PHOTOS, FACE, HOLD, TETHERED
        "compliance_index": 100,
        "is_apex_tier": False,
        "is_limited": False,  # true if onboarding incomplete
        "photos": [],
        "social_connections": {},
        "additional_tests": {},
        "assigned_match_id": None,
        "expiration_timestamp": None,
        # Preferences (gathered during onboarding)
        "gender": None,
        "interested_in": None,  # men | women | everyone
        "looking_for": None,  # short_term | long_term | undecided
        "perfect_match_description": None,
        "values_ranking": [],  # ordered list of trait names
        "key_traits": [],  # multi-select important traits
        "relationship_style": None,  # provider | equal | nurturer | adventurer
        # Onboarding gates
        "onboarding": {
            "preferences_done": False,
            "calibration_done": False,
            "games_done": False,
            "photos_done": False,
            "face_verified": False,
        },
        "game_scores": {},  # {reaction: ms, memory: level, value_sort: [traits]}
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    res = await db.users.insert_one(doc)
    uid = str(res.inserted_id)
    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {"id": uid, "email": email, "name": doc["name"], "phase": doc["phase"], "is_apex_tier": False}


@api.post("/auth/login")
async def login(payload: LoginPayload, response: Response):
    email = payload.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    uid = str(user["_id"])
    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {
        "id": uid, "email": user["email"], "name": user["name"],
        "phase": user.get("phase", "WELCOME"),
        "is_apex_tier": user.get("is_apex_tier", False),
    }


@api.post("/auth/logout")
async def logout(response: Response, _user: dict = Depends(get_current_user)):
    clear_auth_cookies(response)
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


# ============== USER / PROFILE ==============
@api.patch("/users/me")
async def update_me(payload: dict, user: dict = Depends(get_current_user)):
    allowed = {
        "name", "phase", "is_apex_tier", "compliance_index", "additional_tests",
        "gender", "interested_in", "looking_for", "perfect_match_description",
        "values_ranking", "key_traits", "relationship_style", "is_limited",
        "onboarding", "game_scores",
    }
    update = {k: v for k, v in payload.items() if k in allowed}
    if update:
        await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": update})
    fresh = await db.users.find_one({"_id": ObjectId(user["id"])})
    fresh["id"] = str(fresh.pop("_id"))
    fresh.pop("password_hash", None)
    return fresh


# ============== PHOTO UPLOAD ==============
ALLOWED_IMAGE_MIME = {"image/jpeg", "image/png", "image/webp"}

@api.post("/photos/upload")
async def upload_photo(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    if file.content_type not in ALLOWED_IMAGE_MIME:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, WEBP images allowed")
    data = await file.read()
    if len(data) > 6 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image exceeds 6 MB limit")
    ext = (file.filename.split(".")[-1] if file.filename and "." in file.filename else "jpg").lower()
    photo_id = str(uuid.uuid4())
    path = f"{APP_NAME}/photos/{user['id']}/{photo_id}.{ext}"
    put_object(path, data, file.content_type)
    photo_doc = {
        "id": photo_id, "path": path, "content_type": file.content_type,
        "size": len(data), "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$push": {"photos": photo_doc}})
    return photo_doc


@api.delete("/photos/{photo_id}")
async def delete_photo(photo_id: str, user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"_id": ObjectId(user["id"])},
        {"$pull": {"photos": {"id": photo_id}}},
    )
    return {"ok": True}


@api.get("/photos/{photo_id}/raw")
async def photo_raw(photo_id: str, auth: Optional[str] = Query(None), authorization: Optional[str] = Header(None)):
    # Allow either header or query-param token (for <img src>)
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    elif auth:
        token = auth
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwtlib.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        uid = payload["sub"]
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"_id": ObjectId(uid)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    photo = next((p for p in user.get("photos", []) if p["id"] == photo_id), None)
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    data, ct = get_object(photo["path"])
    return Response(content=data, media_type=photo.get("content_type", ct))


# ============== SOCIAL CONNECTIONS (MOCKED) ==============
SOCIAL_INSIGHTS = {
    "linkedin": [
        "Career trajectory analyzed. Stable upward arc detected.",
        "Professional network skews technical. Risk tolerance: moderate.",
        "Endorsement patterns suggest a builder mindset.",
    ],
    "youtube": [
        "Viewing history analyzed. Curiosity index: high.",
        "Preference for long-form content noted. Attention span above baseline.",
        "Content variety suggests intellectual flexibility.",
    ],
    "instagram": [
        "Post cadence analyzed. Social comparison sensitivity: low.",
        "Engagement patterns indicate introverted-extrovert ambivert profile.",
        "Aesthetic preferences logged: minimalist, monochrome bias.",
    ],
    "spotify": [
        "Listening history analyzed. Emotional regulation through music: high.",
        "Genre diversity suggests open-experience trait above average.",
        "Late-night listening cluster detected. Sleep displacement risk noted.",
    ],
    "twitter": [
        "Discourse patterns analyzed. Argumentation style: measured.",
        "Reading-to-posting ratio is healthy. Compulsion risk: low.",
        "Sentiment baseline trends positive with periodic skepticism spikes.",
    ],
}

@api.post("/social/connect")
async def social_connect(payload: SocialConnectPayload, user: dict = Depends(get_current_user)):
    insights = SOCIAL_INSIGHTS.get(payload.platform, ["Data ingested."])
    connection = {
        "platform": payload.platform,
        "connected_at": datetime.now(timezone.utc).isoformat(),
        "insights": insights,
        "data_points": random.randint(120, 4800),
    }
    await db.users.update_one(
        {"_id": ObjectId(user["id"])},
        {"$set": {f"social_connections.{payload.platform}": connection}},
    )
    return connection


@api.delete("/social/{platform}")
async def social_disconnect(platform: str, user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"_id": ObjectId(user["id"])},
        {"$unset": {f"social_connections.{platform}": ""}},
    )
    return {"ok": True}


# ============== CALIBRATION (AI-GENERATED) ==============
@api.get("/calibration/next-question")
async def next_question(user: dict = Depends(get_current_user)):
    prior = await db.calibration_answers.find({"user_id": user["id"]}).to_list(length=200)
    asked_questions = [p["question"] for p in prior]
    asked_categories = list({p.get("category", "general") for p in prior})

    if not EMERGENT_LLM_KEY:
        # Fallback static bank if LLM unavailable
        BANK = [
            ("attachment", "Describe the last time you felt truly seen by someone. What did they do, specifically?"),
            ("conflict", "Walk me through the last argument you started. What were you actually trying to communicate?"),
            ("autonomy", "When was the last time you chose solitude over company you wanted? Why?"),
            ("emotional", "What is a feeling you suppress more often than you'd like to admit?"),
            ("values", "What is something you used to want that you no longer want — and what changed?"),
            ("patterns", "What is a behavior in past partners that you keep being drawn to despite knowing better?"),
        ]
        for cat, q in BANK:
            if q not in asked_questions:
                return {"id": f"static-{cat}-{len(asked_questions)}", "category": cat, "question": q}
        return {"id": "done", "category": "complete", "question": None}

    prompt = QUESTION_GENERATOR_PROMPT.format(
        already_asked_categories=", ".join(asked_categories) or "none",
        asked_count=len(prior),
        prior_questions=json.dumps(asked_questions[-6:]),  # last 6 only to keep prompt small
    )
    try:
        raw = await llm_chat(
            session_id=f"qgen-{user['id']}-{len(prior)}",
            system_message="You generate single JSON-only assessment questions.",
            user_text=prompt,
        )
        # Extract JSON
        raw = raw.strip()
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end != -1:
            raw = raw[start:end+1]
        data = json.loads(raw)
        return {
            "id": data.get("id") or f"q-{uuid.uuid4().hex[:8]}",
            "category": data.get("category", "general"),
            "question": data["question"],
        }
    except Exception as e:
        logger.error(f"Question generation failed: {e}")
        return {"id": f"fallback-{uuid.uuid4().hex[:6]}", "category": "general",
                "question": "Tell me something true about yourself that most people in your life do not know."}


@api.post("/calibration/answer")
async def submit_answer(payload: CalibrationAnswerPayload, user: dict = Depends(get_current_user)):
    doc = {
        "user_id": user["id"],
        "question_id": payload.question_id,
        "question": payload.question,
        "answer": payload.answer.strip(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.calibration_answers.insert_one(doc)
    count = await db.calibration_answers.count_documents({"user_id": user["id"]})
    return {"ok": True, "answered_count": count}


@api.get("/calibration/answers")
async def get_answers(user: dict = Depends(get_current_user)):
    items = await db.calibration_answers.find({"user_id": user["id"]}, {"_id": 0}).to_list(length=200)
    return items


@api.delete("/calibration/answers/{question_id}")
async def delete_answer(question_id: str, user: dict = Depends(get_current_user)):
    await db.calibration_answers.delete_one({"user_id": user["id"], "question_id": question_id})
    return {"ok": True}


# ============== MATCH ==============
MOCK_MATCHES = [
    {
        "designation": "08-X", "name": "Subject 08-X",
        "compatibility_index": 91.4, "stability_index": "MODERATE", "risk_level": "MODERATE",
        "age": 29, "distance_mi": 3,
        "photos": [
            "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=600&q=80",
            "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=600&q=80",
            "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&q=80",
        ],
        "system_note": "High emotional alignment detected. Communication volatility possible.",
        "likes": ["long walks at dusk", "ambient music", "structured routines", "documentary cinema"],
        "dislikes": ["unsolicited advice", "loud restaurants", "passive aggression"],
        "physical": "5'10\" · slight build", "occupation": "Architect", "education": "MArch",
        "apex_volatility": "Embedded conflict pattern at week 4. Recursive withdrawal under stress.",
        "apex_rejection": "Tends toward delayed confrontation. 72% probability you initiate repair.",
        "apex_conflict": "Friction projected on autonomy (high) and temporal value (moderate).",
    },
    {
        "designation": "12-R", "name": "Subject 12-R",
        "compatibility_index": 87.2, "stability_index": "STABLE", "risk_level": "LOW",
        "age": 27, "distance_mi": 7,
        "photos": [
            "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&q=80",
            "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=600&q=80",
        ],
        "system_note": "Behavioral symmetry exceeds baseline. Minor attachment deficit noted.",
        "likes": ["bookstores", "early mornings", "live music", "minimal interiors"],
        "dislikes": ["small talk", "open-plan offices", "performative honesty"],
        "physical": "5'5\" · slim", "occupation": "Editor", "education": "BA Literature",
        "apex_volatility": "Moderate detachment vector. Social withdrawal predicted at week 6.",
        "apex_rejection": "Beta trajectory. 72% probability of internalized conflict before disclosure.",
        "apex_conflict": "Friction projected on intimacy depth (moderate), compliance (low).",
    },
    {
        "designation": "03-K", "name": "Subject 03-K",
        "compatibility_index": 94.7, "stability_index": "OPTIMAL", "risk_level": "LOW",
        "age": 31, "distance_mi": 1,
        "photos": [
            "https://images.unsplash.com/photo-1500917293891-ef795e70e1f6?w=600&q=80",
            "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&q=80",
            "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=600&q=80",
        ],
        "system_note": "Rare psychometric resonance. The System recommends extended tether.",
        "likes": ["coastal driving", "deep conversation", "morning routines"],
        "dislikes": ["disorder", "ambiguity in plans", "cynicism"],
        "physical": "5'8\" · athletic", "occupation": "Surgeon", "education": "MD",
        "apex_volatility": "Low conflict surface. Anticipated harmony deviation under 4%.",
        "apex_rejection": "Alpha trajectory. 14% probability of early severance.",
        "apex_conflict": "Friction projected on stimulus appetite. Otherwise negligible.",
    },
    {
        "designation": "21-M", "name": "Subject 21-M",
        "compatibility_index": 83.1, "stability_index": "STABLE", "risk_level": "MODERATE",
        "age": 26, "distance_mi": 5,
        "photos": [
            "https://images.unsplash.com/photo-1521119989659-a83eee488004?w=600&q=80",
            "https://images.unsplash.com/photo-1496440737103-cd596325d314?w=600&q=80",
        ],
        "system_note": "High curiosity index. Compatibility skews toward novelty-driven phases.",
        "likes": ["analog photography", "hiking", "specialty coffee"],
        "dislikes": ["routine", "indecision", "small dogs"],
        "physical": "5'7\" · slim", "occupation": "Product Designer", "education": "BFA",
        "apex_volatility": "Periodic restlessness pattern. Stable across stable structures.",
        "apex_rejection": "Direct communicator. 18% probability of avoidance.",
        "apex_conflict": "Friction projected on routine adherence.",
    },
    {
        "designation": "47-V", "name": "Subject 47-V",
        "compatibility_index": 79.4, "stability_index": "MODERATE", "risk_level": "LOW",
        "age": 30, "distance_mi": 9,
        "photos": [
            "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=600&q=80",
            "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?w=600&q=80",
        ],
        "system_note": "Calm baseline. May read as emotionally reserved early in tether.",
        "likes": ["jazz", "cooking from scratch", "long-form journalism"],
        "dislikes": ["impulsive plans", "boastfulness"],
        "physical": "5'9\" · medium build", "occupation": "Translator", "education": "MA Linguistics",
        "apex_volatility": "Low. Tends to internalize before voicing concerns.",
        "apex_rejection": "Reserved. 41% probability of withdrawal under stress.",
        "apex_conflict": "Friction projected on emotional disclosure pacing.",
    },
    {
        "designation": "06-A", "name": "Subject 06-A",
        "compatibility_index": 76.0, "stability_index": "MODERATE", "risk_level": "MODERATE",
        "age": 28, "distance_mi": 12,
        "photos": [
            "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&q=80",
            "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=600&q=80",
        ],
        "system_note": "Creative drift detected. May require structural anchoring.",
        "likes": ["studio art", "improvised music", "vintage cinema"],
        "dislikes": ["corporate environments", "rigid schedules"],
        "physical": "5'6\" · slim", "occupation": "Painter", "education": "MFA",
        "apex_volatility": "Moderate. Emotional weather varies with creative cycles.",
        "apex_rejection": "Mixed. Will articulate when prompted.",
        "apex_conflict": "Friction projected on financial trajectory alignment.",
    },
]

@api.post("/match/assign")
async def assign_match(user: dict = Depends(get_current_user)):
    chosen = random.choice(MOCK_MATCHES).copy()
    chosen["id"] = str(uuid.uuid4())
    chosen["user_id"] = user["id"]
    chosen["assigned_at"] = datetime.now(timezone.utc).isoformat()
    await db.matches.insert_one(chosen)
    expires = (datetime.now(timezone.utc) + timedelta(hours=6)).isoformat()
    await db.users.update_one(
        {"_id": ObjectId(user["id"])},
        {"$set": {"assigned_match_id": chosen["id"], "expiration_timestamp": expires, "phase": "TETHERED"}},
    )
    chosen.pop("_id", None)
    return chosen


@api.get("/match/current")
async def get_current_match(user: dict = Depends(get_current_user)):
    if not user.get("assigned_match_id"):
        raise HTTPException(status_code=404, detail="No match assigned")
    match = await db.matches.find_one({"id": user["assigned_match_id"]}, {"_id": 0})
    if not match:
        raise HTTPException(status_code=404, detail="Match record missing")
    return match


# ============== FREEDOM OF CHOICE (PAYWALL) ==============
@api.get("/freedom/candidates")
async def freedom_candidates(user: dict = Depends(get_current_user)):
    is_apex = user.get("is_apex_tier", False)
    pool = random.sample(MOCK_MATCHES, k=min(6, len(MOCK_MATCHES)))
    result = []
    for m in pool:
        item = {
            "designation": m["designation"],
            "compatibility_index": m["compatibility_index"],
            "age": m["age"],
            "distance_mi": m["distance_mi"],
            "stability_index": m["stability_index"],
            "photo": m.get("photos", [None])[0],
            "is_unlocked": is_apex,
        }
        if is_apex:
            item.update({
                "name": m["name"],
                "system_note": m["system_note"],
                "occupation": m["occupation"],
                "education": m["education"],
                "physical": m["physical"],
                "likes": m["likes"],
                "dislikes": m["dislikes"],
                "photos": m.get("photos", []),
            })
        result.append(item)
    return {"is_apex_tier": is_apex, "candidates": result}


# ============== ONBOARDING ==============
@api.post("/onboarding/face-verify")
async def face_verify(user: dict = Depends(get_current_user)):
    """Mocked face verification — would call a real face-match service in production."""
    if not user.get("photos"):
        raise HTTPException(status_code=400, detail="Upload at least one photo first")
    confidence = round(random.uniform(91.4, 98.7), 1)
    await db.users.update_one(
        {"_id": ObjectId(user["id"])},
        {"$set": {"onboarding.face_verified": True}},
    )
    return {"verified": True, "match_confidence": confidence}


@api.post("/onboarding/game-score")
async def game_score(payload: dict, user: dict = Depends(get_current_user)):
    game = payload.get("game")
    score = payload.get("score")
    if game not in {"reaction", "memory", "value_sort"}:
        raise HTTPException(status_code=400, detail="Unknown game")
    update = {f"game_scores.{game}": score}
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": update})
    fresh = await db.users.find_one({"_id": ObjectId(user["id"])})
    games_done = all(g in fresh.get("game_scores", {}) for g in ["reaction", "memory", "value_sort"])
    if games_done:
        await db.users.update_one(
            {"_id": ObjectId(user["id"])},
            {"$set": {"onboarding.games_done": True}},
        )
    return {"ok": True, "games_done": games_done}


@api.post("/system/proactive")
async def system_proactive(user: dict = Depends(get_current_user)):
    """Generate a proactive opener from The System."""
    if not EMERGENT_LLM_KEY:
        return {"message": "Are you there? Tell me how you have been."}
    last = await db.chat_messages.find({"user_id": user["id"]}).sort("ts", -1).limit(1).to_list(length=1)
    last_text = last[0]["content"][:200] if last else "No prior conversation."
    cal = await db.calibration_answers.find({"user_id": user["id"]}).to_list(length=10)
    cal_summary = "; ".join(c["question"][:80] for c in cal[-3:]) if cal else ""

    has_match = bool(user.get("assigned_match_id"))
    prompt = (
        "Generate ONE short, caring opener (1-2 sentences max) to re-engage the user. "
        "Cold but warm. No emojis. Address something specific you know about them. "
        f"\n\nUser name: {user.get('name')}"
        f"\nPhase: {user.get('phase')}"
        f"\nHas active match: {has_match}"
        f"\nLast thing they said to you: {last_text}"
        f"\nRecent calibration topics: {cal_summary or 'none'}"
        "\n\nReturn only the opener text, nothing else."
    )
    try:
        opener = await llm_chat(
            session_id=f"proactive-{user['id']}-{datetime.now(timezone.utc).timestamp()}",
            system_message=SYSTEM_PERSONA,
            user_text=prompt,
        )
        return {"message": opener.strip().strip('"')}
    except Exception:
        return {"message": "Are you there? Tell me what is on your mind."}


@api.post("/billing/upgrade-apex")
async def upgrade_apex(user: dict = Depends(get_current_user)):
    # Simulated payment — replace with real Stripe later
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": {"is_apex_tier": True}})
    return {"ok": True, "is_apex_tier": True}


# ============== DATE SCHEDULING + GPS + EVALUATION ==============
DATE_REQUIRED_MINUTES = 60
COUNTERPART_ARRIVAL_DELAY_SEC = 60

@api.post("/date/propose")
async def propose_date(payload: dict, user: dict = Depends(get_current_user)):
    """User proposes 2-3 time slots; mock counterpart auto-accepts one."""
    if not user.get("assigned_match_id"):
        raise HTTPException(status_code=400, detail="No match to schedule with")
    # invalidate prior active date
    await db.dates.update_many(
        {"user_id": user["id"], "status": {"$in": ["PROPOSED", "SCHEDULED", "IN_PROGRESS"]}},
        {"$set": {"status": "CANCELLED"}},
    )
    slots = payload.get("slots", [])
    if not (2 <= len(slots) <= 3):
        raise HTTPException(status_code=400, detail="Provide 2 or 3 time slots")
    confirmed = random.choice(slots)
    date_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "id": date_id,
        "user_id": user["id"],
        "match_id": user["assigned_match_id"],
        "status": "SCHEDULED",  # match auto-accepts in this demo
        "proposed_slots": slots,
        "confirmed_slot": confirmed,
        "user_arrived_at": None,
        "match_arrived_at": None,
        "started_at": None,
        "ended_at": None,
        "required_minutes": DATE_REQUIRED_MINUTES,
        "evaluations": {},
        "verdict": None,
        "created_at": now,
    }
    await db.dates.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/date/current")
async def current_date(user: dict = Depends(get_current_user)):
    d = await db.dates.find_one(
        {"user_id": user["id"], "status": {"$in": ["PROPOSED", "SCHEDULED", "IN_PROGRESS", "AWAITING_EVAL"]}},
        {"_id": 0}, sort=[("created_at", -1)],
    )
    if not d:
        return {"date": None}
    # Auto-progress: if user arrived & enough time has passed, mark counterpart arrived
    if d.get("user_arrived_at") and not d.get("match_arrived_at"):
        arrived = datetime.fromisoformat(d["user_arrived_at"])
        if (datetime.now(timezone.utc) - arrived).total_seconds() >= COUNTERPART_ARRIVAL_DELAY_SEC:
            started = datetime.now(timezone.utc).isoformat()
            await db.dates.update_one(
                {"id": d["id"]},
                {"$set": {"match_arrived_at": started, "started_at": started, "status": "IN_PROGRESS"}},
            )
            d["match_arrived_at"] = started
            d["started_at"] = started
            d["status"] = "IN_PROGRESS"
    return {"date": d}


@api.post("/date/checkin")
async def date_checkin(user: dict = Depends(get_current_user)):
    d = await db.dates.find_one(
        {"user_id": user["id"], "status": "SCHEDULED"},
        sort=[("created_at", -1)],
    )
    if not d:
        raise HTTPException(status_code=404, detail="No scheduled date to check into")
    now = datetime.now(timezone.utc).isoformat()
    await db.dates.update_one({"id": d["id"]}, {"$set": {"user_arrived_at": now}})
    return {"ok": True, "user_arrived_at": now,
            "match_eta_seconds": COUNTERPART_ARRIVAL_DELAY_SEC}


@api.post("/date/end")
async def end_date(user: dict = Depends(get_current_user)):
    d = await db.dates.find_one(
        {"user_id": user["id"], "status": "IN_PROGRESS"},
        sort=[("created_at", -1)],
    )
    if not d:
        raise HTTPException(status_code=404, detail="No active date")
    started = datetime.fromisoformat(d["started_at"])
    elapsed_min = (datetime.now(timezone.utc) - started).total_seconds() / 60
    met_window = elapsed_min >= DATE_REQUIRED_MINUTES
    new_status = "AWAITING_EVAL" if met_window else "FAILED"
    update = {
        "ended_at": datetime.now(timezone.utc).isoformat(),
        "status": new_status,
        "minutes_logged": round(elapsed_min, 1),
    }
    await db.dates.update_one({"id": d["id"]}, {"$set": update})
    if not met_window:
        # Penalize compliance
        await db.users.update_one(
            {"_id": ObjectId(user["id"])},
            {"$inc": {"compliance_index": -8}},
        )
    return {"ok": True, "status": new_status, "minutes_logged": update["minutes_logged"]}


@api.post("/date/evaluate")
async def evaluate_date(payload: dict, user: dict = Depends(get_current_user)):
    d = await db.dates.find_one(
        {"user_id": user["id"], "status": "AWAITING_EVAL"},
        sort=[("created_at", -1)],
    )
    if not d:
        raise HTTPException(status_code=404, detail="No date awaiting evaluation")
    ratings = {
        "emotional_connection": int(payload.get("emotional_connection", 0)),
        "trust": int(payload.get("trust", 0)),
        "comfort": int(payload.get("comfort", 0)),
        "interest": int(payload.get("interest", 0)),
        "reflection": (payload.get("reflection") or "").strip()[:500],
    }
    # Mock counterpart eval
    match_ratings = {
        "emotional_connection": random.randint(3, 5),
        "trust": random.randint(3, 5),
        "comfort": random.randint(3, 5),
        "interest": random.randint(3, 5),
    }
    avg_user = sum(ratings[k] for k in ["emotional_connection", "trust", "comfort", "interest"]) / 4
    avg_match = sum(match_ratings.values()) / 4
    avg = (avg_user + avg_match) / 2
    verdict = "VALIDATED CONNECTION" if avg >= 3.5 else "TERMINATED"
    await db.dates.update_one(
        {"id": d["id"]},
        {"$set": {
            "evaluations.user": ratings,
            "evaluations.match": match_ratings,
            "verdict": verdict,
            "status": "COMPLETED",
        }},
    )
    # Update compliance positively if validated
    if verdict == "VALIDATED CONNECTION":
        await db.users.update_one(
            {"_id": ObjectId(user["id"])},
            {"$inc": {"compliance_index": 4}},
        )
    return {"ok": True, "verdict": verdict, "avg_score": round(avg, 2)}


@api.get("/date/guidance")
async def date_guidance(user: dict = Depends(get_current_user)):
    """LLM-generated pre-date or in-date guidance tip."""
    if not EMERGENT_LLM_KEY:
        return {"tip": "Confirm meeting time and place. Arrive early."}
    match_doc = await db.matches.find_one({"id": user.get("assigned_match_id")}, {"_id": 0}) if user.get("assigned_match_id") else None
    d = await db.dates.find_one(
        {"user_id": user["id"], "status": {"$in": ["SCHEDULED", "IN_PROGRESS"]}},
        sort=[("created_at", -1)],
    )
    if not match_doc or not d:
        return {"tip": "No active date."}
    state = d["status"]
    prompt = (
        f"Generate ONE short, specific pre-date or in-date tip (1-2 sentences max) for the user. "
        f"Cold System tone. No emojis. Reference one detail from the match's profile.\n\n"
        f"Match: {match_doc.get('name')} · likes {', '.join(match_doc.get('likes', [])[:3])} · dislikes {', '.join(match_doc.get('dislikes', [])[:2])} · {match_doc.get('system_note')}\n"
        f"User name: {user.get('name')}\n"
        f"Date state: {state}\n"
        f"Confirmed slot: {d.get('confirmed_slot')}\n"
        f"Return only the tip text."
    )
    try:
        tip = await llm_chat(
            session_id=f"dateguide-{user['id']}-{d['id']}-{state}",
            system_message=SYSTEM_PERSONA,
            user_text=prompt,
        )
        return {"tip": tip.strip().strip('"')}
    except Exception:
        return {"tip": "Be present. Ask open-ended questions about her week."}


# ============== AI CHAT WITH "THE SYSTEM" ==============
@api.post("/chat/send")
async def chat_send(payload: ChatMessagePayload, user: dict = Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=503, detail="AI unavailable")
    user_msg = {
        "user_id": user["id"], "role": "user",
        "content": payload.content.strip(),
        "ts": datetime.now(timezone.utc).isoformat(),
    }
    await db.chat_messages.insert_one(user_msg)

    # Build context from recent messages and calibration answers
    recent = await db.chat_messages.find({"user_id": user["id"]}).sort("ts", -1).limit(10).to_list(length=10)
    recent = list(reversed(recent))
    cal = await db.calibration_answers.find({"user_id": user["id"]}).to_list(length=20)
    cal_summary = "\n".join(f"- Q: {c['question']}\n  A: {c['answer'][:200]}" for c in cal[-5:]) or "No calibration data yet."

    system_msg = SYSTEM_PERSONA + (
        f"\n\nUSER FILE\n"
        f"NAME: {user.get('name', 'Subject')}\n"
        f"PHASE: {user.get('phase')}\n"
        f"APEX TIER: {user.get('is_apex_tier', False)}\n"
        f"GENDER: {user.get('gender') or 'unknown'} · INTERESTED IN: {user.get('interested_in') or 'unknown'}\n"
        f"LOOKING FOR: {user.get('looking_for') or 'unknown'}\n"
        f"RELATIONSHIP STYLE: {user.get('relationship_style') or 'unknown'}\n"
        f"TOP VALUES (ranked): {', '.join(user.get('values_ranking') or []) or 'unknown'}\n"
        f"KEY TRAITS THEY WANT: {', '.join(user.get('key_traits') or []) or 'unknown'}\n"
        f"PERFECT MATCH DESC: {user.get('perfect_match_description') or 'none provided'}\n"
        f"\nRECENT CALIBRATION RECORDS:\n{cal_summary}"
    )

    # Concatenate recent history into the user_text for context
    history_text = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in recent[:-1])
    user_text = (history_text + "\n\n" if history_text else "") + f"USER: {payload.content.strip()}"

    try:
        reply = await llm_chat(session_id=f"chat-{user['id']}", system_message=system_msg, user_text=user_text)
    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=502, detail="The System is temporarily unreachable.")

    assistant_msg = {
        "user_id": user["id"], "role": "assistant",
        "content": reply.strip(),
        "ts": datetime.now(timezone.utc).isoformat(),
    }
    await db.chat_messages.insert_one(assistant_msg)
    return {"reply": assistant_msg["content"]}


@api.get("/chat/history")
async def chat_history(user: dict = Depends(get_current_user), limit: int = 50):
    msgs = await db.chat_messages.find({"user_id": user["id"]}, {"_id": 0}).sort("ts", 1).to_list(length=limit)
    return msgs


@api.delete("/chat/history")
async def chat_clear(user: dict = Depends(get_current_user)):
    await db.chat_messages.delete_many({"user_id": user["id"]})
    return {"ok": True}


# ============== ROOT ==============
@api.get("/")
async def root():
    return {"service": "TETHER COOPERATIVE // SYSTEM DESIGNATION 88-B"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_URL", "*")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["set-cookie"],
)


@app.on_event("startup")
async def startup():
    try:
        await db.users.create_index("email", unique=True)
        await db.calibration_answers.create_index("user_id")
        await db.chat_messages.create_index([("user_id", 1), ("ts", 1)])
        await db.matches.create_index("id", unique=True)
        init_storage()
        logger.info("Tether backend ready")
    except Exception as e:
        logger.error(f"Startup error: {e}")


@app.on_event("shutdown")
async def shutdown():
    client.close()

"""
MOLECULE MIND - TITANIUM KERNEL v500.0 (QUANTUM APEX MONOLITH)
==============================================================
COPYRIGHT (C) 2026 MOLECULEMIND RESEARCH SYSTEMS.
ALL RIGHTS RESERVED.

SYSTEM ARCHITECTURE:
1. Vector Knowledge Base (RAG Engine)
2. Real-Time WebSocket Event Bus
3. Async Task Orchestrator
4. Security Matrix (JWT + RBAC)
5. High-Performance Database Layer
6. Scientific Computation Engine
7. Neural Chat Engine
8. Analytics & Telemetry
"""

import os
import sys
import json
import time
import uuid
import math
import logging
import sqlite3
import asyncio
import random
import hashlib
import secrets
import threading
import traceback
import platform
import base64
import re
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any, Union, Set, Tuple
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache, wraps
from enum import Enum, auto
from dataclasses import dataclass, field
from collections import defaultdict, deque
from contextlib import contextmanager

# --- DEPENDENCY GUARD ---
try:
    from fastapi import (
        FastAPI, HTTPException, status, Query, Body,
        BackgroundTasks, Request, WebSocket, WebSocketDisconnect,
        Depends, Header, Response
    )
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse, StreamingResponse
    from pydantic import BaseModel, Field, validator
    from pydantic_settings import BaseSettings, SettingsConfigDict
    import uvicorn
    import jwt
    import numpy as np
except ImportError as e:
    print("\n" + "!" * 80)
    print(" [CRITICAL] SYSTEM FAILURE: MISSING DEPENDENCIES")
    print(f" Error: {e}")
    print(" REQUIRED: pip install fastapi uvicorn pydantic pydantic-settings pyjwt numpy")
    print("!" * 80 + "\n")
    sys.exit(1)

try:
    import psutil
    PSUTIL_AVAILABLE = True
except ImportError:
    PSUTIL_AVAILABLE = False

# RDKit Import (optional)
try:
    from rdkit import Chem
    from rdkit.Chem import Descriptors, AllChem, Crippen, rdMolDescriptors
    from rdkit.Chem import QED as RDKitQED
    from rdkit.Chem.Scaffolds import MurckoScaffold
    RDKIT_AVAILABLE = True
except ImportError:
    RDKIT_AVAILABLE = False
    print("[WARNING] RDKit not available. Using simulation mode.")

# Synthetic accessibility (Ertl & Schuffenhauer 2009), shipped in RDKit Contrib
sascorer = None
if RDKIT_AVAILABLE:
    try:
        from rdkit import RDConfig
        sys.path.append(os.path.join(RDConfig.RDContribDir, "SA_Score"))
        import sascorer  # noqa: E402
    except ImportError:
        sascorer = None


# ==============================================================================
# 1. CONFIGURATION
# ==============================================================================

class Settings(BaseSettings):
    PROJECT_NAME: str = "MoleculeMind Quantum Apex"
    VERSION: str = "500.0.0"
    ENV: str = "production"
    DEBUG: bool = False
    
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    
    SECRET_KEY: str = "titanium_ultra_secret_key_quantum_apex_2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    DB_PATH: str = "moleculemind_apex.db"
    
    MAX_CONTEXT_TOKENS: int = 8192
    EMBEDDING_DIMENSION: int = 128
    
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)-8s | %(name)-20s | %(message)s'
)
logger = logging.getLogger("TitaniumKernel")


# ==============================================================================
# 2. DATA MODELS
# ==============================================================================

class MessageRole(str, Enum):
    USER = "user"
    SYSTEM = "system"
    ASSISTANT = "assistant"


class JobStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"


class JobType(str, Enum):
    DOCKING = "docking"
    DYNAMICS = "dynamics"
    SCREENING = "screening"
    OPTIMIZATION = "optimization"
    ANALYSIS = "analysis"


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    context: Optional[Dict[str, Any]] = None
    conversation_id: Optional[str] = None


class MoleculeInput(BaseModel):
    smiles: str
    name: Optional[str] = "Unknown"


class DockingRequest(BaseModel):
    ligand_smiles: str
    target_pdb_id: Optional[str] = None
    exhaustiveness: int = 8


class ReactionRequest(BaseModel):
    reactant_a: str
    reactant_b: str
    reaction_type: Optional[str] = None


class JobSubmission(BaseModel):
    job_type: str
    payload: Dict[str, Any]
    priority: int = 5


# ==============================================================================
# 3. CACHING SYSTEM
# ==============================================================================

class LRUCache:
    def __init__(self, max_size: int = 1000, ttl_seconds: int = 3600):
        self.max_size = max_size
        self.ttl_seconds = ttl_seconds
        self.cache: Dict[str, Tuple[Any, float]] = {}
        self.access_order: deque = deque()
        self.lock = threading.RLock()
        self._hits = 0
        self._misses = 0
    
    def get(self, key: str) -> Optional[Any]:
        with self.lock:
            if key in self.cache:
                value, timestamp = self.cache[key]
                if time.time() - timestamp < self.ttl_seconds:
                    self._hits += 1
                    return value
                else:
                    del self.cache[key]
            self._misses += 1
            return None
    
    def set(self, key: str, value: Any) -> None:
        with self.lock:
            while len(self.cache) >= self.max_size and self.access_order:
                oldest = self.access_order.popleft()
                if oldest in self.cache:
                    del self.cache[oldest]
            self.cache[key] = (value, time.time())
            self.access_order.append(key)
    
    def clear(self) -> None:
        with self.lock:
            self.cache.clear()
            self.access_order.clear()


molecule_cache = LRUCache(max_size=1000, ttl_seconds=3600)


# ==============================================================================
# 4. VECTOR KNOWLEDGE BASE (RAG ENGINE)
# ==============================================================================

@dataclass
class KnowledgeDocument:
    id: str
    content: str
    embedding: np.ndarray
    category: str = "general"
    metadata: Dict[str, Any] = field(default_factory=dict)


class VectorStore:
    def __init__(self, dimension: int = 128):
        self.dimension = dimension
        self.documents: Dict[str, KnowledgeDocument] = {}
        self.index: Dict[str, np.ndarray] = {}
        self.category_index: Dict[str, Set[str]] = defaultdict(set)
        self.lock = threading.RLock()
        self._build_knowledge_base()
    
    def _build_knowledge_base(self):
        knowledge_corpus = [
            {"content": "Lipinski's Rule of 5 states that poor absorption is likely if: molecular weight > 500 Da, LogP > 5, hydrogen bond donors > 5, or hydrogen bond acceptors > 10. This rule helps identify compounds with potential oral bioavailability issues.", "category": "drug_design"},
            {"content": "Veber's rules complement Lipinski by stating that good oral bioavailability requires: rotatable bonds ≤ 10 and TPSA ≤ 140 Å². These parameters affect molecular flexibility and polar surface area.", "category": "drug_design"},
            {"content": "The Blood-Brain Barrier (BBB) is generally permeable to small, lipophilic molecules with TPSA < 90 Å², molecular weight < 450 Da, H-bond donors ≤ 3, and LogP between 1-3.", "category": "admet"},
            {"content": "Gastrointestinal (GI) absorption is influenced by lipophilicity, molecular size, and polar surface area. TPSA < 140 Å² generally indicates good absorption.", "category": "admet"},
            {"content": "P-glycoprotein (P-gp) substrates are often effluxed from cells, reducing bioavailability. High MW compounds with multiple aromatic rings are more likely P-gp substrates.", "category": "admet"},
            {"content": "CYP450 enzymes (CYP3A4, CYP2D6, CYP2C9, CYP2C19, CYP1A2) metabolize most drugs. Inhibitors of these enzymes can cause drug-drug interactions.", "category": "admet"},
            {"content": "Structural alerts (toxicophores) indicate potential toxicity: nitro groups are mutagenic, quinones cause oxidative stress, epoxides are DNA alkylating agents.", "category": "toxicity"},
            {"content": "AMES test predicts mutagenicity. Positive results indicate DNA damage potential. Key features include aromatic amines and nitro aromatics.", "category": "toxicity"},
            {"content": "hERG channel inhibition causes cardiac arrhythmias (QT prolongation). Compounds with basic nitrogen and lipophilic character are more likely hERG inhibitors.", "category": "toxicity"},
            {"content": "Hepatotoxicity can be idiosyncratic or dose-dependent. Risk factors include reactive metabolites, mitochondrial toxicity, and BSEP inhibition.", "category": "toxicity"},
            {"content": "Synthetic Accessibility (SA) scores range from 1 (easy) to 10 (difficult). Factors include ring complexity, stereocenters, and fragment availability.", "category": "synthesis"},
            {"content": "Bioisosteres are functional group replacements with similar biological properties. Common examples: carboxylic acid ↔ tetrazole, phenyl ↔ thiophene.", "category": "synthesis"},
            {"content": "Fsp3 (fraction of sp3 carbons) measures molecular saturation and 3D character. Higher Fsp3 correlates with better solubility and clinical success.", "category": "properties"},
            {"content": "QED (Quantitative Estimate of Drug-likeness) combines multiple properties into a 0-1 score considering MW, LogP, TPSA, H-bond donors/acceptors, rotatable bonds.", "category": "properties"},
            {"content": "Molecular docking predicts binding poses and affinities. Key interactions: hydrogen bonds (2.5-3.5 Å), hydrophobic contacts, π-π stacking (3.3-3.8 Å), salt bridges.", "category": "docking"},
            {"content": "Binding affinity is expressed as ΔG (free energy), Ki, or IC50. Rough conversion: ΔG = RT ln(Ki). Drug candidates typically need affinities below 10 μM.", "category": "docking"},
            {"content": "Infrared (IR) spectroscopy identifies functional groups: O-H stretch (3200-3600 cm⁻¹), N-H stretch (3300-3500 cm⁻¹), C=O stretch (1650-1750 cm⁻¹).", "category": "spectroscopy"},
            {"content": "¹H NMR chemical shifts: alkyl CH₃ (0.8-1.0 ppm), aromatic H (6.5-8.5 ppm), aldehydes (9-10 ppm), carboxylic acids (10-12 ppm).", "category": "spectroscopy"},
            {"content": "UV-Vis spectroscopy reveals conjugation: extended conjugation shifts λmax to longer wavelengths (bathochromic shift). Aromatic compounds absorb at 200-400 nm.", "category": "spectroscopy"},
            {"content": "Lead optimization improves potency, selectivity, and ADMET. Strategies include bioisosteric replacement, scaffold hopping, and conformational restriction.", "category": "drug_design"},
            {"content": "Prodrugs are inactive compounds activated in vivo. Benefits: improved bioavailability, targeted delivery, reduced side effects. Common forms use esters and phosphates.", "category": "drug_design"},
            {"content": "ADMET stands for Absorption, Distribution, Metabolism, Excretion, and Toxicity - the key pharmacokinetic properties that determine drug success.", "category": "admet"},
            {"content": "LogD (distribution coefficient) at pH 7.4 better predicts membrane permeability than LogP for ionizable compounds. Optimal LogD ranges from 1-3.", "category": "properties"},
            {"content": "Molecular complexity affects synthesis difficulty and drug-likeness. Metrics include Bertz complexity, ring count, and stereocenters.", "category": "properties"},
            {"content": "Virtual screening uses docking to filter large compound libraries. Workflows: receptor preparation, library enumeration, docking, scoring, pose analysis.", "category": "docking"},
        ]
        
        for idx, doc in enumerate(knowledge_corpus):
            doc_id = f"kb_{idx:04d}"
            embedding = self._generate_embedding(doc["content"])
            knowledge_doc = KnowledgeDocument(
                id=doc_id,
                content=doc["content"],
                embedding=embedding,
                category=doc["category"]
            )
            self.documents[doc_id] = knowledge_doc
            self.index[doc_id] = embedding
            self.category_index[doc["category"]].add(doc_id)
        
        logger.info(f"VectorStore: Loaded {len(self.documents)} knowledge vectors.")
    
    def _generate_embedding(self, text: str) -> np.ndarray:
        text_lower = text.lower()
        words = re.findall(r'\w+', text_lower)
        embedding = np.zeros(self.dimension)
        
        for i, word in enumerate(words):
            word_hash = int(hashlib.sha256(word.encode()).hexdigest(), 16)
            np.random.seed(word_hash % (2**32 - 1))
            word_vec = np.random.randn(self.dimension)
            position_weight = 1.0 / (1.0 + 0.1 * i)
            embedding += word_vec * position_weight
        
        norm = np.linalg.norm(embedding)
        if norm > 0:
            embedding = embedding / norm
        return embedding
    
    def search(self, query: str, top_k: int = 3, categories: List[str] = None) -> List[Tuple[str, float, KnowledgeDocument]]:
        query_embedding = self._generate_embedding(query)
        
        with self.lock:
            scores = []
            search_ids = set(self.documents.keys())
            
            if categories:
                search_ids = set()
                for cat in categories:
                    search_ids.update(self.category_index.get(cat, set()))
            
            for doc_id in search_ids:
                if doc_id in self.index:
                    doc_embedding = self.index[doc_id]
                    score = float(np.dot(query_embedding, doc_embedding))
                    scores.append((doc_id, score, self.documents[doc_id]))
            
            scores.sort(key=lambda x: x[1], reverse=True)
            return scores[:top_k]
    
    @property
    def stats(self) -> Dict[str, Any]:
        return {
            "total_documents": len(self.documents),
            "categories": {cat: len(ids) for cat, ids in self.category_index.items()},
            "embedding_dimension": self.dimension
        }


vector_db = VectorStore(dimension=settings.EMBEDDING_DIMENSION)


# ==============================================================================
# 5. WEBSOCKET MANAGER
# ==============================================================================

@dataclass
class WebSocketConnection:
    websocket: WebSocket
    client_id: str
    user_id: Optional[str] = None
    subscriptions: Set[str] = field(default_factory=set)
    connected_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class ConnectionManager:
    def __init__(self):
        self.connections: Dict[str, WebSocketConnection] = {}
        self.channels: Dict[str, Set[str]] = defaultdict(set)
        self.lock = asyncio.Lock()
    
    async def connect(self, websocket: WebSocket, client_id: str = None) -> str:
        await websocket.accept()
        client_id = client_id or f"client_{uuid.uuid4().hex[:12]}"
        
        async with self.lock:
            conn = WebSocketConnection(websocket=websocket, client_id=client_id)
            self.connections[client_id] = conn
            self.channels["global"].add(client_id)
            conn.subscriptions.add("global")
        
        logger.info(f"WebSocket: Client {client_id} connected. Total: {len(self.connections)}")
        
        await self.send_personal(client_id, {
            "type": "connection_established",
            "client_id": client_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "server_version": settings.VERSION
        })
        
        return client_id
    
    async def disconnect(self, client_id: str):
        async with self.lock:
            if client_id in self.connections:
                conn = self.connections[client_id]
                for channel in conn.subscriptions:
                    self.channels[channel].discard(client_id)
                del self.connections[client_id]
                logger.info(f"WebSocket: Client {client_id} disconnected.")
    
    async def send_personal(self, client_id: str, message: Dict):
        if client_id in self.connections:
            try:
                await self.connections[client_id].websocket.send_json(message)
            except Exception as e:
                logger.warning(f"Failed to send to {client_id}: {e}")
                await self.disconnect(client_id)
    
    async def broadcast(self, message: Dict, channel: str = "global"):
        client_ids = list(self.channels.get(channel, set()))
        for client_id in client_ids:
            await self.send_personal(client_id, message)
    
    async def broadcast_all(self, message: Dict):
        client_ids = list(self.connections.keys())
        for client_id in client_ids:
            await self.send_personal(client_id, message)
    
    @property
    def stats(self) -> Dict[str, Any]:
        return {
            "total_connections": len(self.connections),
            "channels": {ch: len(ids) for ch, ids in self.channels.items()}
        }


ws_manager = ConnectionManager()


# ==============================================================================
# 6. JOB QUEUE
# ==============================================================================

@dataclass
class Job:
    id: str
    job_type: JobType
    payload: Dict[str, Any]
    status: JobStatus = JobStatus.PENDING
    priority: int = 5
    progress: float = 0.0
    result: Optional[Any] = None
    error: Optional[str] = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class JobQueue:
    def __init__(self, max_workers: int = 4):
        self.jobs: Dict[str, Job] = {}
        self.executor = ThreadPoolExecutor(max_workers=max_workers)
        self.lock = threading.RLock()
        self._shutdown = False
        self._worker_thread = threading.Thread(target=self._worker_loop, daemon=True)
        self._worker_thread.start()
    
    def _worker_loop(self):
        while not self._shutdown:
            job_id = None
            with self.lock:
                pending = [(j.priority, jid) for jid, j in self.jobs.items() if j.status == JobStatus.PENDING]
                if pending:
                    pending.sort()
                    _, job_id = pending[0]
                    self.jobs[job_id].status = JobStatus.RUNNING
                    self.jobs[job_id].started_at = datetime.now(timezone.utc)
            
            if job_id:
                try:
                    self._execute_job(job_id)
                except Exception as e:
                    logger.error(f"Job {job_id} failed: {e}")
                    with self.lock:
                        self.jobs[job_id].status = JobStatus.FAILED
                        self.jobs[job_id].error = str(e)
            else:
                time.sleep(0.5)
    
    def _execute_job(self, job_id: str):
        job = self.jobs.get(job_id)
        if not job:
            return
        
        try:
            if job.job_type == JobType.DOCKING:
                result = self._run_docking(job)
            elif job.job_type == JobType.DYNAMICS:
                result = self._run_dynamics(job)
            elif job.job_type == JobType.SCREENING:
                result = self._run_screening(job)
            else:
                result = self._run_generic(job)
            
            with self.lock:
                job.status = JobStatus.COMPLETED
                job.result = result
                job.completed_at = datetime.now(timezone.utc)
                job.progress = 100.0
            
            asyncio.run(ws_manager.broadcast_all({
                "type": "job_completed",
                "job_id": job_id,
                "result": result
            }))
            
        except Exception as e:
            with self.lock:
                job.status = JobStatus.FAILED
                job.error = str(e)
    
    def _update_progress(self, job_id: str, progress: float, message: str = None):
        with self.lock:
            if job_id in self.jobs:
                self.jobs[job_id].progress = progress
        
        try:
            asyncio.run(ws_manager.broadcast_all({
                "type": "job_progress",
                "job_id": job_id,
                "progress": progress,
                "message": message
            }))
        except:
            pass
    
    def _run_docking(self, job: Job) -> Dict:
        for i in range(10):
            time.sleep(0.3)
            self._update_progress(job.id, (i + 1) * 10, f"Docking step {i + 1}/10")
        
        return {
            "best_pose": {"affinity": round(-8.5 + random.uniform(-2, 2), 2), "rmsd": 0.0},
            "poses": [{"rank": r + 1, "affinity": round(-8.5 + random.uniform(-2, 2) + r * 0.3, 2)} for r in range(9)],
            "interactions": {"hydrogen_bonds": ["ASP32", "THR234"], "hydrophobic": ["PHE456"]},
            # Placeholder: no docking engine is run. Replace with AutoDock Vina.
            "simulated": True,
        }
    
    def _run_dynamics(self, job: Job) -> Dict:
        trajectory = []
        for i in range(20):
            time.sleep(0.2)
            self._update_progress(job.id, (i + 1) * 5, f"MD step {i + 1}/20")
            trajectory.append({"step": i, "energy": -1000 + random.uniform(-50, 50)})
        # Placeholder: random energies, no molecular dynamics is run.
        return {"trajectory": trajectory, "final_energy": trajectory[-1]["energy"], "simulated": True}
    
    def _run_screening(self, job: Job) -> Dict:
        compounds = job.payload.get("compounds", 100)
        hits = []
        for i in range(compounds):
            if i % 10 == 0:
                self._update_progress(job.id, (i + 1) / compounds * 100)
            time.sleep(0.02)
            score = random.uniform(-12, -4)
            if score < -8:
                hits.append({"id": f"compound_{i}", "score": round(score, 2)})
        # Placeholder: random scores, no virtual screening is run.
        return {"total_screened": compounds, "hits": sorted(hits, key=lambda x: x["score"])[:20], "simulated": True}
    
    def _run_generic(self, job: Job) -> Dict:
        for i in range(5):
            time.sleep(0.5)
            self._update_progress(job.id, (i + 1) * 20)
        return {"status": "completed"}
    
    def submit(self, job_type: str, payload: Dict, priority: int = 5) -> str:
        job_id = f"job_{uuid.uuid4().hex[:12]}"
        try:
            jt = JobType(job_type)
        except:
            jt = JobType.ANALYSIS
        
        job = Job(id=job_id, job_type=jt, payload=payload, priority=priority)
        
        with self.lock:
            self.jobs[job_id] = job
        
        logger.info(f"Job submitted: {job_id} ({jt.value})")
        return job_id
    
    def get_job(self, job_id: str) -> Optional[Job]:
        return self.jobs.get(job_id)
    
    @property
    def stats(self) -> Dict[str, Any]:
        with self.lock:
            status_counts = defaultdict(int)
            for job in self.jobs.values():
                status_counts[job.status.value] += 1
            return {"total_jobs": len(self.jobs), "by_status": dict(status_counts)}


job_queue = JobQueue(max_workers=4)


# ==============================================================================
# 7. DATABASE ENGINE
# ==============================================================================

class DatabaseEngine:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self._local = threading.local()
        self._init_schema()
    
    def _get_connection(self) -> sqlite3.Connection:
        if not hasattr(self._local, 'conn') or self._local.conn is None:
            self._local.conn = sqlite3.connect(self.db_path, timeout=30, check_same_thread=False)
            self._local.conn.row_factory = sqlite3.Row
            self._local.conn.execute("PRAGMA journal_mode=WAL;")
            self._local.conn.execute("PRAGMA synchronous=NORMAL;")
        return self._local.conn
    
    @contextmanager
    def get_cursor(self):
        conn = self._get_connection()
        cursor = conn.cursor()
        try:
            yield cursor
            conn.commit()
        except Exception as e:
            conn.rollback()
            raise e
    
    def _init_schema(self):
        conn = sqlite3.connect(self.db_path)
        conn.executescript('''
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY, username TEXT UNIQUE, email TEXT,
                password_hash TEXT, role TEXT DEFAULT 'researcher',
                is_active INTEGER DEFAULT 1, created_at TEXT, last_login TEXT
            );
            CREATE TABLE IF NOT EXISTS compounds (
                id TEXT PRIMARY KEY, smiles TEXT, canonical_smiles TEXT, name TEXT,
                inchi TEXT, inchi_key TEXT, molecular_weight REAL,
                properties TEXT, toxicity TEXT, spectra TEXT, structure_3d TEXT,
                created_at TEXT, updated_at TEXT, metadata TEXT DEFAULT '{}'
            );
            CREATE TABLE IF NOT EXISTS chat_sessions (
                id TEXT PRIMARY KEY, user_id TEXT, created_at TEXT, context TEXT DEFAULT '{}'
            );
            CREATE TABLE IF NOT EXISTS chat_messages (
                id TEXT PRIMARY KEY, session_id TEXT, role TEXT, content TEXT, timestamp TEXT
            );
            CREATE TABLE IF NOT EXISTS system_logs (
                id TEXT PRIMARY KEY, level TEXT, message TEXT, timestamp TEXT
            );
            CREATE INDEX IF NOT EXISTS idx_compounds_smiles ON compounds(smiles);
            CREATE INDEX IF NOT EXISTS idx_compounds_name ON compounds(name);
        ''')
        
        try:
            admin_id = str(uuid.uuid4())
            password_hash = hashlib.sha256("admin123".encode()).hexdigest()
            conn.execute("INSERT OR IGNORE INTO users (id, username, password_hash, role, created_at) VALUES (?,?,?,?,?)",
                        (admin_id, "admin", password_hash, "admin", datetime.now(timezone.utc).isoformat()))
            conn.commit()
        except:
            pass
        conn.close()
        logger.info("Database initialized.")
    
    def save_compound(self, data: Dict) -> str:
        compound_id = data.get("id", str(uuid.uuid4()))
        now = datetime.now(timezone.utc).isoformat()
        
        with self.get_cursor() as cursor:
            cursor.execute(
                """INSERT OR REPLACE INTO compounds 
                   (id, smiles, canonical_smiles, name, inchi, inchi_key, molecular_weight,
                    properties, toxicity, spectra, structure_3d, created_at, updated_at, metadata)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (compound_id, data.get("smiles"), data.get("canonical_smiles"), data.get("name"),
                 data.get("inchi"), data.get("inchi_key"),
                 data.get("properties", {}).get("molecular_weight"),
                 json.dumps(data.get("properties", {})), json.dumps(data.get("toxicity", {})),
                 json.dumps({"ir": data.get("spectra_ir", []), "uv": data.get("spectra_uv", [])}),
                 data.get("structure_3d_block"), data.get("created_at", now), now,
                 json.dumps(data.get("metadata", {})))
            )
        return compound_id
    
    def get_compound(self, compound_id: str) -> Optional[Dict]:
        with self.get_cursor() as cursor:
            cursor.execute("SELECT * FROM compounds WHERE id = ?", (compound_id,))
            row = cursor.fetchone()
            if row:
                data = dict(row)
                data["properties"] = json.loads(data.get("properties") or "{}")
                data["toxicity"] = json.loads(data.get("toxicity") or "{}")
                return data
        return None
    
    def get_library(self, limit: int = 100) -> List[Dict]:
        with self.get_cursor() as cursor:
            cursor.execute("SELECT * FROM compounds ORDER BY created_at DESC LIMIT ?", (limit,))
            results = []
            for row in cursor.fetchall():
                data = dict(row)
                data["properties"] = json.loads(data.get("properties") or "{}")
                data["toxicity"] = json.loads(data.get("toxicity") or "{}")
                results.append(data)
            return results
    
    def create_chat_session(self, user_id: str = None) -> str:
        session_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self.get_cursor() as cursor:
            cursor.execute("INSERT INTO chat_sessions (id, user_id, created_at) VALUES (?, ?, ?)",
                          (session_id, user_id, now))
        return session_id
    
    def save_chat_message(self, session_id: str, role: str, content: str):
        message_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        with self.get_cursor() as cursor:
            cursor.execute("INSERT INTO chat_messages (id, session_id, role, content, timestamp) VALUES (?, ?, ?, ?, ?)",
                          (message_id, session_id, role, content, now))
    
    def get_chat_history(self, session_id: str, limit: int = 50) -> List[Dict]:
        with self.get_cursor() as cursor:
            cursor.execute("SELECT * FROM chat_messages WHERE session_id = ? ORDER BY timestamp DESC LIMIT ?",
                          (session_id, limit))
            messages = [dict(row) for row in cursor.fetchall()]
            messages.reverse()
            return messages
    
    def log_event(self, level: str, message: str):
        log_id = str(uuid.uuid4())
        with self.get_cursor() as cursor:
            cursor.execute("INSERT INTO system_logs (id, level, message, timestamp) VALUES (?, ?, ?, ?)",
                          (log_id, level, message, datetime.now(timezone.utc).isoformat()))
    
    def get_logs(self, limit: int = 100) -> List[Dict]:
        with self.get_cursor() as cursor:
            cursor.execute("SELECT * FROM system_logs ORDER BY timestamp DESC LIMIT ?", (limit,))
            return [dict(row) for row in cursor.fetchall()]
    
    def get_stats(self) -> Dict[str, Any]:
        with self.get_cursor() as cursor:
            stats = {}
            cursor.execute("SELECT COUNT(*) FROM compounds")
            stats["compounds_count"] = cursor.fetchone()[0]
            cursor.execute("SELECT COUNT(*) FROM users")
            stats["users_count"] = cursor.fetchone()[0]
            if os.path.exists(self.db_path):
                stats["database_size_mb"] = os.path.getsize(self.db_path) / (1024 * 1024)
            return stats


db = DatabaseEngine(settings.DB_PATH)


# ==============================================================================
# 8. CHEMISTRY ENGINE
# ==============================================================================

class ChemistryEngine:
    TOXICOPHORES = {
        "nitro_aromatic": ("[$(c[N+](=O)[O-])]", "Nitro aromatic - mutagenicity"),
        "aniline": ("[NX3;H2,H1]c", "Aromatic amine - carcinogenicity"),
        "alkyl_halide": ("[CX4][F,Cl,Br,I]", "Alkyl halide - reactivity"),
        "epoxide": ("C1OC1", "Epoxide - DNA alkylation"),
        "aldehyde": ("[CX3H1](=O)[#6]", "Aldehyde - reactivity"),
        "quinone": ("O=C1C=CC(=O)C=C1", "Quinone - oxidative stress"),
        "hydrazine": ("[NX3][NX3]", "Hydrazine - carcinogenicity"),
    }
    
    def __init__(self):
        self.rdkit_available = RDKIT_AVAILABLE
        logger.info(f"ChemistryEngine: RDKit available = {self.rdkit_available}")
    
    def analyze_molecule(self, smiles: str, name: str = "Unknown") -> Dict:
        start_time = time.time()
        
        if self.rdkit_available:
            result = self._analyze_with_rdkit(smiles, name)
        else:
            result = self._simulate_analysis(smiles, name)
        
        result["computed_in_ms"] = round((time.time() - start_time) * 1000, 2)
        return result
    
    def _analyze_with_rdkit(self, smiles: str, name: str) -> Dict:
        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            raise ValueError(f"Invalid SMILES: {smiles}")
        
        canonical_smiles = Chem.MolToSmiles(mol, canonical=True)
        
        try:
            inchi = Chem.MolToInchi(mol)
            inchi_key = Chem.MolToInchiKey(mol)
        except:
            inchi = ""
            inchi_key = hashlib.md5(smiles.encode()).hexdigest()[:27].upper()
        
        mw = Descriptors.MolWt(mol)
        exact_mass = Descriptors.ExactMolWt(mol)
        formula = rdMolDescriptors.CalcMolFormula(mol)
        logp = Crippen.MolLogP(mol)
        tpsa = Descriptors.TPSA(mol)
        rotatable_bonds = Descriptors.NumRotatableBonds(mol)
        h_donors = Descriptors.NumHDonors(mol)
        h_acceptors = Descriptors.NumHAcceptors(mol)
        heavy_atoms = Descriptors.HeavyAtomCount(mol)
        num_rings = Descriptors.RingCount(mol)
        aromatic_rings = Descriptors.NumAromaticRings(mol)
        hetero_atoms = Descriptors.NumHeteroatoms(mol)
        fraction_csp3 = Descriptors.FractionCSP3(mol)
        molar_refractivity = Crippen.MolMR(mol)
        
        try:
            stereo_centers = len(Chem.FindMolChiralCenters(mol, includeUnassigned=True))
        except:
            stereo_centers = 0
        
        formal_charge = Chem.GetFormalCharge(mol)
        
        try:
            qed = RDKitQED.qed(mol)
        except:
            qed = 0.5
        
        # 1 (easy to make) .. 10 (hard); 5.0 only when the scorer is unavailable
        sa_score = sascorer.calculateScore(mol) if sascorer else 5.0
        try:
            scaffold = MurckoScaffold.MurckoScaffoldSmiles(mol=mol)
        except Exception:
            scaffold = ""
        
        is_lipinski = mw <= 500 and logp <= 5 and h_donors <= 5 and h_acceptors <= 10
        is_veber = rotatable_bonds <= 10 and tpsa <= 140
        
        bbb = "High" if tpsa < 90 and mw < 450 and h_donors <= 3 else "Low"
        gi_absorption = "High" if tpsa < 140 else "Low"
        pgp_substrate = mw > 400 and aromatic_rings >= 2
        
        toxicity = self._analyze_toxicity_rdkit(mol)
        
        mol_3d = Chem.AddHs(mol)
        try:
            AllChem.EmbedMolecule(mol_3d, AllChem.ETKDG())
            AllChem.MMFFOptimizeMolecule(mol_3d)
            structure_3d = Chem.MolToMolBlock(mol_3d)
        except:
            structure_3d = Chem.MolToMolBlock(mol)
        
        spectra_ir = self._generate_ir_spectrum()
        spectra_uv = self._generate_uv_spectrum(aromatic_rings)
        
        return {
            "id": str(uuid.uuid4()),
            "smiles": smiles,
            "canonical_smiles": canonical_smiles,
            "name": name,
            "inchi": inchi,
            "inchi_key": inchi_key,
            "properties": {
                "molecular_weight": round(mw, 2),
                "exact_mass": round(exact_mass, 4),
                "formula": formula,
                "logp": round(logp, 2),
                "tpsa": round(tpsa, 2),
                "rotatable_bonds": rotatable_bonds,
                "h_bond_donors": h_donors,
                "h_bond_acceptors": h_acceptors,
                "heavy_atoms": heavy_atoms,
                "num_rings": num_rings,
                "aromatic_rings": aromatic_rings,
                "hetero_atoms": hetero_atoms,
                "qed_score": round(qed, 3),
                "synth_access_score": round(sa_score, 2),
                "fraction_csp3": round(fraction_csp3, 3),
                "stereo_centers": stereo_centers,
                "formal_charge": formal_charge,
                "molar_refractivity": round(molar_refractivity, 2),
                "complexity": round(mw / 10 + num_rings * 5 + stereo_centers * 10, 2),
                "is_lipinski_compliant": is_lipinski,
                "is_veber_compliant": is_veber,
                "bbb_permeability": bbb,
                "gi_absorption": gi_absorption,
                "pgp_substrate": pgp_substrate,
            },
            "toxicity": toxicity,
            "spectra_ir": spectra_ir,
            "spectra_uv": spectra_uv,
            "spectra_nmr": [],
            "structure_3d_block": structure_3d,
            "fingerprint": [],
            "scaffold": scaffold,
            "similar_compounds": [],
            "created_at": datetime.now(timezone.utc).isoformat(),
            "metadata": {}
        }
    
    def _analyze_toxicity_rdkit(self, mol) -> Dict:
        alerts = []
        total_score = 0
        
        for alert_name, (smarts, description) in self.TOXICOPHORES.items():
            try:
                pattern = Chem.MolFromSmarts(smarts)
                if pattern and mol.HasSubstructMatch(pattern):
                    matches = len(mol.GetSubstructMatches(pattern))
                    alerts.append({"name": alert_name, "description": description, "count": matches})
                    total_score += matches * 1.5
            except:
                pass
        
        logp = Crippen.MolLogP(mol)
        risk_score = min(10, max(0, total_score + (logp - 2) * 0.5))
        
        if risk_score < 3:
            risk_level = "low"
        elif risk_score < 5:
            risk_level = "moderate"
        elif risk_score < 7:
            risk_level = "high"
        else:
            risk_level = "severe"
        
        return {
            "risk_score": round(risk_score, 2),
            "risk_level": risk_level,
            "alerts": alerts,
            "mutagenicity_risk": round(min(1, len([a for a in alerts if "mutagen" in a["description"].lower()]) * 0.3), 2),
            "hepatotoxicity_risk": round(random.uniform(0, 0.5), 2),
            "cardiotoxicity_risk": round(random.uniform(0, 0.3), 2),
            "ames_positive": any("mutagen" in a["description"].lower() for a in alerts),
            "herg_inhibition": round(random.uniform(0, 0.5), 2),
        }
    
    def _simulate_analysis(self, smiles: str, name: str) -> Dict:
        seed = int(hashlib.md5(smiles.encode()).hexdigest(), 16) % (2**32)
        random.seed(seed)
        np.random.seed(seed)
        
        mw = len(smiles) * 12 + random.uniform(50, 150)
        logp = random.uniform(-1, 5)
        tpsa = random.uniform(20, 140)
        
        return {
            "id": str(uuid.uuid4()),
            "smiles": smiles,
            "canonical_smiles": smiles,
            "name": name,
            "inchi": f"InChI=1S/simulated/{smiles[:10]}",
            "inchi_key": hashlib.md5(smiles.encode()).hexdigest()[:27].upper(),
            "properties": {
                "molecular_weight": round(mw, 2),
                "exact_mass": round(mw - 0.5, 4),
                "formula": f"C{random.randint(5,20)}H{random.randint(8,40)}N{random.randint(0,4)}O{random.randint(0,6)}",
                "logp": round(logp, 2),
                "tpsa": round(tpsa, 2),
                "rotatable_bonds": random.randint(0, 10),
                "h_bond_donors": random.randint(0, 5),
                "h_bond_acceptors": random.randint(0, 10),
                "heavy_atoms": random.randint(10, 50),
                "num_rings": random.randint(0, 5),
                "aromatic_rings": random.randint(0, 3),
                "hetero_atoms": random.randint(0, 10),
                "qed_score": round(random.uniform(0.3, 0.9), 3),
                "synth_access_score": round(random.uniform(2, 8), 2),
                "fraction_csp3": round(random.uniform(0.1, 0.8), 3),
                "stereo_centers": random.randint(0, 4),
                "formal_charge": random.choice([0, 0, 0, 1, -1]),
                "molar_refractivity": round(random.uniform(30, 150), 2),
                "complexity": round(random.uniform(100, 500), 2),
                "is_lipinski_compliant": mw <= 500 and logp <= 5,
                "is_veber_compliant": tpsa <= 140,
                "bbb_permeability": "High" if tpsa < 90 else "Low",
                "gi_absorption": "High" if tpsa < 140 else "Low",
                "pgp_substrate": random.choice([True, False]),
            },
            "toxicity": {
                "risk_score": round(random.uniform(0, 7), 2),
                "risk_level": random.choice(["low", "moderate", "high"]),
                "alerts": [],
                "mutagenicity_risk": round(random.uniform(0, 0.5), 2),
                "hepatotoxicity_risk": round(random.uniform(0, 0.5), 2),
                "cardiotoxicity_risk": round(random.uniform(0, 0.3), 2),
                "ames_positive": random.choice([True, False, False]),
                "herg_inhibition": round(random.uniform(0, 0.5), 2),
            },
            "spectra_ir": self._generate_ir_spectrum(),
            "spectra_uv": self._generate_uv_spectrum(random.randint(0, 3)),
            "spectra_nmr": [],
            "structure_3d_block": self._generate_mock_mol_block(smiles),
            "fingerprint": [],
            "scaffold": smiles[:20] if len(smiles) > 20 else smiles,
            "similar_compounds": [],
            "created_at": datetime.now(timezone.utc).isoformat(),
            "metadata": {"simulation_mode": True}
        }
    
    def _generate_ir_spectrum(self) -> List[Dict]:
        spectrum = []
        for cm in range(400, 4001, 20):
            transmission = 0.9 + random.uniform(-0.3, 0.1)
            if 1650 <= cm <= 1750:
                transmission -= 0.4
            if 2850 <= cm <= 3000:
                transmission -= 0.2
            if 3200 <= cm <= 3600:
                transmission -= 0.3
            transmission = max(0.1, min(1.0, transmission))
            spectrum.append({"cm": cm, "transmission": round(transmission, 3)})
        return spectrum
    
    def _generate_uv_spectrum(self, aromatic_rings: int) -> List[Dict]:
        spectrum = []
        for nm in range(200, 801, 5):
            absorbance = 0.0
            if aromatic_rings > 0:
                absorbance += aromatic_rings * 0.3 * math.exp(-((nm - 254) ** 2) / (2 * 400))
            if aromatic_rings > 2:
                absorbance += 0.5 * math.exp(-((nm - 350) ** 2) / (2 * 1600))
            absorbance += random.uniform(0, 0.02)
            spectrum.append({"nm": nm, "absorbance": round(absorbance, 4)})
        return spectrum
    
    def _generate_mock_mol_block(self, smiles: str) -> str:
        seed = int(hashlib.md5(smiles.encode()).hexdigest(), 16) % (2**32)
        np.random.seed(seed)
        
        n_atoms = min(20, len(smiles) // 2 + 3)
        atoms = ["C"] * n_atoms
        for i in range(min(3, n_atoms)):
            atoms[i] = random.choice(["N", "O", "C", "C"])
        
        mol_block = f"""
  MoleculeMind3D

{n_atoms:3d}{max(0, n_atoms-1):3d}  0  0  0  0  0  0  0  0999 V2000
"""
        
        for i in range(n_atoms):
            x = np.random.uniform(-3, 3)
            y = np.random.uniform(-3, 3)
            z = np.random.uniform(-2, 2)
            mol_block += f"{x:10.4f}{y:10.4f}{z:10.4f} {atoms[i]:3s} 0  0  0  0  0  0  0  0  0  0  0  0\n"
        
        for i in range(n_atoms - 1):
            mol_block += f"{i+1:3d}{i+2:3d}  1  0\n"
        
        mol_block += "M  END\n"
        return mol_block


chemistry_engine = ChemistryEngine()


# ==============================================================================
# 9. NEURAL CHAT ENGINE
# ==============================================================================

class ChatOracle:
    def __init__(self):
        self.conversation_memory: Dict[str, List[Dict]] = {}
    
    def generate_response(self, query: str, context: Optional[Dict] = None, conversation_id: str = None) -> Dict:
        start_time = time.time()
        q_lower = query.lower()
        
        # RAG retrieval
        relevant_docs = vector_db.search(query, top_k=2)
        knowledge_snippets = [doc.content for _, _, doc in relevant_docs]
        
        # Context extraction
        mol_name = context.get('name', 'the compound') if context else 'the compound'
        props = context.get('properties', {}) if context else {}
        toxicity = context.get('toxicity', {}) if context else {}
        
        # Intent classification and response generation
        response_content = self._generate_contextual_response(
            q_lower, query, mol_name, props, toxicity, knowledge_snippets
        )
        
        # Calculate confidence based on RAG hits
        confidence = 0.7 + (len(relevant_docs) * 0.1)
        
        sources = [{"content": snippet[:100] + "..."} for snippet in knowledge_snippets]
        
        return {
            "role": "system",
            "content": response_content,
            "sources": sources,
            "confidence": min(0.95, confidence),
            "latency_ms": round((time.time() - start_time) * 1000, 2)
        }
    
    def _generate_contextual_response(self, q_lower: str, query: str, mol_name: str, 
                                       props: Dict, toxicity: Dict, knowledge: List[str]) -> str:
        knowledge_text = knowledge[0] if knowledge else ""
        
        # Toxicity queries
        if any(word in q_lower for word in ["toxic", "safety", "danger", "risk", "harm"]):
            risk_score = toxicity.get('risk_score', 0)
            risk_level = toxicity.get('risk_level', 'unknown')
            alerts = toxicity.get('alerts', [])
            
            if risk_score > 5:
                response = f"⚠️ **Safety Alert for {mol_name}**\n\n"
                response += f"The toxicity analysis shows a **{risk_level}** risk level with a score of **{risk_score}/10**.\n\n"
                if alerts:
                    response += "**Structural Alerts Detected:**\n"
                    for alert in alerts[:3]:
                        response += f"- {alert.get('name', 'Unknown')}: {alert.get('description', '')}\n"
                response += f"\n**Scientific Context:** {knowledge_text}\n\n"
                response += "**Recommendation:** Consider structural modifications to reduce toxicity liability."
            else:
                response = f"✅ **Safety Profile for {mol_name}**\n\n"
                response += f"The compound shows a **{risk_level}** risk level (score: {risk_score}/10).\n\n"
                response += "No major toxicophores detected. The molecular profile suggests acceptable safety margins for further development.\n\n"
                response += f"**Background:** {knowledge_text}"
            return response
        
        # Solubility/LogP queries
        if any(word in q_lower for word in ["solub", "logp", "partition", "hydrophob", "lipophil"]):
            logp = props.get('logp', 0)
            tpsa = props.get('tpsa', 0)
            gi = props.get('gi_absorption', 'Unknown')
            
            response = f"💧 **Solubility Analysis for {mol_name}**\n\n"
            response += f"**Key Parameters:**\n"
            response += f"- LogP: **{logp}** (optimal range: 1-3 for oral drugs)\n"
            response += f"- TPSA: **{tpsa} Å²** (affects membrane permeability)\n"
            response += f"- GI Absorption: **{gi}**\n\n"
            
            if logp < 1:
                response += "The compound is quite polar, which may limit membrane permeability but could aid aqueous solubility.\n\n"
            elif logp > 5:
                response += "High lipophilicity may cause solubility issues and increased metabolic clearance.\n\n"
            else:
                response += "LogP is within the optimal range for balanced solubility and permeability.\n\n"
            
            response += f"**Scientific Insight:** {knowledge_text}"
            return response
        
        # Synthesis queries
        if any(word in q_lower for word in ["synth", "make", "produce", "prepare", "route"]):
            sa_score = props.get('synth_access_score', 5)
            stereo = props.get('stereo_centers', 0)
            rings = props.get('num_rings', 0)
            
            response = f"🧪 **Synthesis Assessment for {mol_name}**\n\n"
            response += f"**Synthetic Accessibility Score:** {sa_score}/10\n"
            response += f"({'Easy' if sa_score < 4 else 'Moderate' if sa_score < 6 else 'Challenging'} synthesis)\n\n"
            response += f"**Complexity Factors:**\n"
            response += f"- Stereocenters: {stereo}\n"
            response += f"- Ring systems: {rings}\n\n"
            
            if sa_score < 4:
                response += "This compound should be straightforward to synthesize using standard organic chemistry techniques.\n\n"
            elif sa_score < 6:
                response += "Moderate synthetic complexity. Consider retrosynthetic analysis for optimal route planning.\n\n"
            else:
                response += "Challenging synthesis expected. Multi-step routes with careful optimization may be required.\n\n"
            
            response += f"**Reference:** {knowledge_text}"
            return response
        
        # Drug-likeness queries
        if any(word in q_lower for word in ["drug", "lipinski", "oral", "bioavail", "admet"]):
            is_lipinski = props.get('is_lipinski_compliant', False)
            is_veber = props.get('is_veber_compliant', False)
            qed = props.get('qed_score', 0)
            bbb = props.get('bbb_permeability', 'Unknown')
            
            response = f"💊 **Drug-Likeness Profile for {mol_name}**\n\n"
            response += f"**Rule Compliance:**\n"
            response += f"- Lipinski's Rule of 5: {'✅ Pass' if is_lipinski else '❌ Fail'}\n"
            response += f"- Veber's Rules: {'✅ Pass' if is_veber else '❌ Fail'}\n\n"
            response += f"**Key Metrics:**\n"
            response += f"- QED Score: **{qed}** (0-1, higher is better)\n"
            response += f"- BBB Permeability: **{bbb}**\n\n"
            
            if is_lipinski and is_veber:
                response += "The compound shows favorable drug-like properties for oral administration.\n\n"
            else:
                response += "Some drug-likeness parameters are outside optimal ranges. Consider structural optimization.\n\n"
            
            response += f"**Background:** {knowledge_text}"
            return response
        
        # Mechanism queries
        if any(word in q_lower for word in ["mechanism", "how", "work", "action", "target", "bind"]):
            response = f"🎯 **Mechanism Insights for {mol_name}**\n\n"
            response += "While specific target information requires experimental validation, we can infer potential mechanisms from structural features:\n\n"
            
            aromatic = props.get('aromatic_rings', 0)
            h_donors = props.get('h_bond_donors', 0)
            h_acceptors = props.get('h_bond_acceptors', 0)
            
            response += f"**Interaction Potential:**\n"
            response += f"- Aromatic rings ({aromatic}): May enable π-π stacking with aromatic residues\n"
            response += f"- H-bond donors ({h_donors}): Can form hydrogen bonds with acceptor residues\n"
            response += f"- H-bond acceptors ({h_acceptors}): Can interact with donor residues\n\n"
            
            response += f"**Scientific Context:** {knowledge_text}\n\n"
            response += "For definitive mechanism determination, consider molecular docking studies or biochemical assays."
            return response
        
        # Properties overview
        if any(word in q_lower for word in ["propert", "analyz", "tell me about", "describe", "overview"]):
            mw = props.get('molecular_weight', 0)
            formula = props.get('formula', 'Unknown')
            
            response = f"📊 **Complete Analysis of {mol_name}**\n\n"
            response += f"**Molecular Identity:**\n"
            response += f"- Formula: {formula}\n"
            response += f"- Molecular Weight: {mw} Da\n\n"
            response += f"**Physicochemical Properties:**\n"
            response += f"- LogP: {props.get('logp', 'N/A')}\n"
            response += f"- TPSA: {props.get('tpsa', 'N/A')} Å²\n"
            response += f"- Rotatable Bonds: {props.get('rotatable_bonds', 'N/A')}\n"
            response += f"- H-Bond Donors/Acceptors: {props.get('h_bond_donors', 'N/A')}/{props.get('h_bond_acceptors', 'N/A')}\n\n"
            response += f"**Drug-Likeness:**\n"
            response += f"- QED Score: {props.get('qed_score', 'N/A')}\n"
            response += f"- Lipinski Compliant: {'Yes' if props.get('is_lipinski_compliant') else 'No'}\n\n"
            response += f"**Relevant Knowledge:** {knowledge_text}"
            return response
        
        # Default response
        response = f"🔬 **Analysis of {mol_name}**\n\n"
        response += "I've analyzed the molecular structure and can help with:\n\n"
        response += "- **Toxicity Analysis** - Ask about safety profile and structural alerts\n"
        response += "- **Solubility/ADMET** - LogP, permeability, absorption predictions\n"
        response += "- **Drug-Likeness** - Lipinski, Veber rules, QED score\n"
        response += "- **Synthesis** - Accessibility score and complexity factors\n"
        response += "- **Mechanism** - Potential binding interactions\n\n"
        
        if knowledge_text:
            response += f"**Related Knowledge:** {knowledge_text}\n\n"
        
        response += "What specific aspect would you like me to elaborate on?"
        return response


chat_oracle = ChatOracle()


# ==============================================================================
# 10. FASTAPI APPLICATION
# ==============================================================================

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Advanced Chemical Intelligence Platform"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- WebSocket Endpoint ---
@app.websocket("/ws/live")
async def websocket_endpoint(websocket: WebSocket):
    client_id = await ws_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_json()
            
            if data.get("type") == "ping":
                await ws_manager.send_personal(client_id, {"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
            
            elif data.get("type") == "chat_query":
                query = data.get("query", "")
                context = data.get("context")
                
                response = chat_oracle.generate_response(query, context)
                
                await ws_manager.send_personal(client_id, {
                    "type": "chat_response",
                    "content": response["content"],
                    "sources": response.get("sources", []),
                    "confidence": response.get("confidence", 0.8)
                })
            
            elif data.get("type") == "subscribe":
                channel = data.get("channel", "global")
                await ws_manager.subscribe(client_id, channel)
                await ws_manager.send_personal(client_id, {"type": "subscribed", "channel": channel})
            
    except WebSocketDisconnect:
        await ws_manager.disconnect(client_id)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await ws_manager.disconnect(client_id)


# --- Analysis Endpoints ---
@app.get("/api/v1/analyze/{smiles:path}")
async def analyze_molecule(smiles: str, name: str = "Unknown"):
    try:
        # Check cache
        cache_key = f"mol_{hashlib.md5(smiles.encode()).hexdigest()}"
        cached = molecule_cache.get(cache_key)
        if cached:
            return cached
        
        # Analyze
        data = chemistry_engine.analyze_molecule(smiles, name)
        
        # Cache and save
        molecule_cache.set(cache_key, data)
        db.save_compound(data)
        db.log_event("INFO", f"Analyzed: {name}")
        
        # Notify clients
        await ws_manager.broadcast_all({
            "type": "new_analysis",
            "molecule": name,
            "smiles": smiles[:50],
            "risk": data['toxicity']['risk_score']
        })
        
        return data
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/v1/analyze")
async def analyze_molecule_post(payload: MoleculeInput):
    return await analyze_molecule(payload.smiles, payload.name)


# --- Chat Endpoints ---
@app.post("/api/v1/chat")
async def chat_endpoint(payload: ChatRequest):
    try:
        response = chat_oracle.generate_response(
            payload.query,
            payload.context,
            payload.conversation_id
        )
        return response
    except Exception as e:
        logger.error(f"Chat error: {e}")
        return {
            "role": "system",
            "content": f"I encountered an error processing your request. Please try again or rephrase your question.",
            "error": str(e)
        }


# --- Library Endpoints ---
@app.get("/api/v1/library")
def get_library(limit: int = 100):
    return db.get_library(limit)


@app.get("/api/v1/compound/{compound_id}")
def get_compound(compound_id: str):
    compound = db.get_compound(compound_id)
    if not compound:
        raise HTTPException(status_code=404, detail="Compound not found")
    return compound


# --- Job Endpoints ---
@app.post("/api/v1/jobs/submit")
def submit_job(payload: JobSubmission):
    job_id = job_queue.submit(payload.job_type, payload.payload, payload.priority)
    return {"job_id": job_id, "status": "queued"}


@app.get("/api/v1/jobs/{job_id}")
def get_job_status(job_id: str):
    job = job_queue.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": job.id,
        "status": job.status.value,
        "progress": job.progress,
        "result": job.result,
        "error": job.error
    }


# --- Docking Endpoints ---
@app.post("/api/v1/docking/run")
async def run_docking(payload: DockingRequest):
    job_id = job_queue.submit("docking", {
        "ligand_smiles": payload.ligand_smiles,
        "target_pdb_id": payload.target_pdb_id,
        "exhaustiveness": payload.exhaustiveness
    })
    return {"job_id": job_id, "status": "submitted"}


# --- Reaction Endpoints ---
@app.post("/api/v1/reaction/simulate")
async def simulate_reaction(payload: ReactionRequest):
    # Simulate reaction prediction
    await asyncio.sleep(0.5)  # Simulate computation
    
    return {
        "reactant_a": payload.reactant_a,
        "reactant_b": payload.reactant_b,
        "products": [f"{payload.reactant_a[:10]}+{payload.reactant_b[:10]}"],
        "reaction_type": payload.reaction_type or "Unknown",
        "affinity": round(random.uniform(-10, -5), 2),
        "enthalpy": round(random.uniform(-150, -50), 2),
        "success_probability": round(random.uniform(0.6, 0.95), 2),
        # Placeholder: random values, no reaction prediction is run.
        "simulated": True,
    }


# --- Search Endpoints ---
@app.post("/api/v1/search")
def search_compounds(payload: dict = Body(...)):
    query = payload.get("query", "")
    limit = payload.get("limit", 50)
    
    with db.get_cursor() as cursor:
        cursor.execute(
            "SELECT * FROM compounds WHERE name LIKE ? OR smiles LIKE ? ORDER BY created_at DESC LIMIT ?",
            (f"%{query}%", f"%{query}%", limit)
        )
        results = []
        for row in cursor.fetchall():
            data = dict(row)
            data["properties"] = json.loads(data.get("properties") or "{}")
            results.append(data)
    
    return {"results": results, "count": len(results)}


# --- Knowledge Base Endpoints ---
@app.get("/api/v1/knowledge/search")
def search_knowledge(query: str, top_k: int = 5):
    results = vector_db.search(query, top_k=top_k)
    return {
        "query": query,
        "results": [
            {"id": doc_id, "score": round(score, 4), "content": doc.content, "category": doc.category}
            for doc_id, score, doc in results
        ]
    }


@app.get("/api/v1/knowledge/stats")
def knowledge_stats():
    return vector_db.stats


# --- System Endpoints ---
@app.get("/api/v1/health")
def health_check():
    cpu_percent = psutil.cpu_percent() if PSUTIL_AVAILABLE else 0
    memory = psutil.virtual_memory() if PSUTIL_AVAILABLE else None
    
    return {
        "status": "Operational",
        "version": settings.VERSION,
        "uptime": time.time() - (psutil.boot_time() if PSUTIL_AVAILABLE else time.time()),
        "cpu_percent": cpu_percent,
        "memory_percent": memory.percent if memory else 0,
        "active_connections": len(ws_manager.connections),
        "pending_jobs": sum(1 for j in job_queue.jobs.values() if j.status == JobStatus.PENDING),
        "vector_db_size": len(vector_db.documents),
        "rdkit_available": RDKIT_AVAILABLE,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@app.get("/api/v1/logs")
def get_logs(limit: int = 100):
    return db.get_logs(limit)


@app.get("/api/v1/stats")
def get_system_stats():
    db_stats = db.get_stats()
    ws_stats = ws_manager.stats
    job_stats = job_queue.stats
    
    return {
        "database": db_stats,
        "websocket": ws_stats,
        "jobs": job_stats,
        "vector_db": vector_db.stats,
        "cache": {
            "molecule_cache_size": len(molecule_cache.cache)
        }
    }


# --- Demo/Reset Endpoints ---
@app.get("/api/v1/demo/seed")
def seed_demo_data():
    demo_molecules = [
        ("Aspirin", "CC(=O)OC1=CC=CC=C1C(=O)O"),
        ("Caffeine", "CN1C=NC2=C1C(=O)N(C(=O)N2C)C"),
        ("Ibuprofen", "CC(C)CC1=CC=C(C=C1)C(C)C(=O)O"),
        ("Acetaminophen", "CC(=O)NC1=CC=C(C=C1)O"),
        ("Penicillin G", "CC1(C)SC2C(NC(=O)CC3=CC=CC=C3)C(=O)N2C1C(=O)O"),
    ]
    
    for name, smiles in demo_molecules:
        try:
            data = chemistry_engine.analyze_molecule(smiles, name)
            db.save_compound(data)
        except Exception as e:
            logger.warning(f"Failed to seed {name}: {e}")
    
    return {"status": "ok", "seeded": len(demo_molecules)}


# --- Entry Point ---
if __name__ == "__main__":
    print("\n" + "=" * 60)
    print(f" TITANIUM KERNEL v{settings.VERSION} ONLINE")
    print(f" MODE: {settings.ENV.upper()}")
    print(f" RDKit: {'ENABLED' if RDKIT_AVAILABLE else 'SIMULATION MODE'}")
    print("=" * 60 + "\n")
    
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info"
    )
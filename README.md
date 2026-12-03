# MoleculeMind

[![CI](https://github.com/Dhruvachaitanya13/Molecule-Mind/actions/workflows/ci.yml/badge.svg)](https://github.com/Dhruvachaitanya13/Molecule-Mind/actions/workflows/ci.yml)

A drug-discovery workbench. Paste a SMILES string and get RDKit descriptors, drug-likeness, toxicity alerts and the Murcko scaffold, next to an interactive 3D view of the molecule.

![Caffeine in the MoleculeMind workbench: 3D structure, IR spectrum and molecular metrics](docs/screenshot.jpg)

## What's computed, and what isn't yet

| Feature | Status |
|---|---|
| Descriptors: MW, exact mass, formula, logP, TPSA, H-bond donors/acceptors, rotatable bonds, rings, Fsp3, stereocentres, molar refractivity | **RDKit** |
| Drug-likeness: QED, Lipinski and Veber rules | **RDKit** |
| Synthetic accessibility score (Ertl & Schuffenhauer 2009) | **RDKit Contrib** |
| Murcko scaffold, InChI / InChIKey, canonical SMILES, 3D conformer | **RDKit** |
| Toxicity alerts (toxicophore SMARTS matching) | RDKit substructure rules |
| IR spectrum | Approximate: peaks placed from detected functional groups, not computed |
| Docking, molecular dynamics, virtual screening, reaction prediction | **Simulated**: random values, marked `"simulated": true` in every response |
| Chat assistant | Rule-based answers over the computed properties; no LLM |

Without RDKit installed, the backend falls back to a heuristic mode and marks results with `metadata.simulation_mode`.

## Run it

Backend (FastAPI, port 8000):

```bash
cd backend-ml
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python main.py
```

A SQLite database (`moleculemind_apex.db`) is created on first start; set `DB_PATH` to put it elsewhere.

Frontend (React + Vite, port 5173):

```bash
cd frontend
npm install
npm run dev
```

The frontend calls the backend at `http://127.0.0.1:8000/api/v1`.

## API

Interactive docs at http://localhost:8000/docs. Main routes:

| Method | Path | |
|---|---|---|
| `GET` | `/api/v1/analyze/{smiles}?name=` | full analysis |
| `GET` | `/api/v1/library` | analysed compounds |
| `POST` | `/api/v1/search` | search the library |
| `POST` | `/api/v1/chat` | ask about a molecule |
| `GET` | `/api/v1/health` | status, including whether RDKit is available |

## Tests

```bash
cd backend-ml
pip install -r requirements-dev.txt
pytest
```

The tests check real values: aspirin is C9H8O4, 180.16 g/mol, InChIKey `BSYNRYMUTXBXSQ-UHFFFAOYSA-N`, scaffold benzene, SA score between 1 and 3. CI runs them and builds the frontend on every pull request.

## Stack

FastAPI · RDKit · SQLite · React 19 · Vite · Tailwind · 3Dmol.js · Recharts

## Known gaps

- Docking, dynamics, screening and reactions are placeholders (see the table above).
- `backend-core/` is an Express stub that nothing calls yet.
- `npm run lint` reports 31 errors, mostly unused variables.

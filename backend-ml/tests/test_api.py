"""API tests against real RDKit results. Run from backend-ml/: pytest"""

import os
import sys
from pathlib import Path

import pytest

os.environ.setdefault("DB_PATH", str(Path(__file__).parent / "test.db"))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

client = TestClient(main.app)
ASPIRIN = "CC(=O)OC1=CC=CC=C1C(=O)O"


@pytest.fixture(scope="session", autouse=True)
def _cleanup_db():
    yield
    for suffix in ("", "-shm", "-wal"):
        Path(os.environ["DB_PATH"] + suffix).unlink(missing_ok=True)


def test_health_reports_rdkit():
    body = client.get("/api/v1/health").json()
    assert body["rdkit_available"] is True


def test_aspirin_descriptors_match_known_values():
    body = client.get(f"/api/v1/analyze/{ASPIRIN}", params={"name": "Aspirin"}).json()
    props = body["properties"]
    assert props["formula"] == "C9H8O4"
    assert props["molecular_weight"] == pytest.approx(180.16, abs=0.01)
    assert props["h_bond_donors"] == 1
    assert props["is_lipinski_compliant"] is True
    assert body["inchi_key"] == "BSYNRYMUTXBXSQ-UHFFFAOYSA-N"


def test_scaffold_and_sa_score_are_computed():
    props_body = client.get(f"/api/v1/analyze/{ASPIRIN}").json()
    assert props_body["scaffold"] == "c1ccccc1"
    # Ertl & Schuffenhauer SA score: aspirin is easy to make (~1.6 on a 1-10 scale)
    assert 1.0 <= props_body["properties"]["synth_access_score"] < 3.0


def test_reaction_endpoint_is_flagged_as_simulated():
    body = client.post(
        "/api/v1/reaction/simulate", json={"reactant_a": "CCO", "reactant_b": "CC(=O)O"}
    ).json()
    assert body["simulated"] is True

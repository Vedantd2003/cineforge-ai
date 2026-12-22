import os
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)


def _directed_project():
    p = client.post("/api/projects", json={"name": "Test Film", "prompt": "A young superhero discovers he can control time in a crowded city"}).json()
    return client.post(f"/api/projects/{p['id']}/direct", json={"provider": "demo"}).json()


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_library_and_styles():
    lib = client.get("/api/library").json()
    assert len(lib["production_modes"]) == 14
    assert "Dolly zoom" in lib["camera_movements"]
    styles = client.get("/api/styles").json()
    assert len(styles) >= 31
    assert all("negative_constraints" in s["config"] for s in styles)


def test_full_director_pipeline():
    p = _directed_project()
    assert p["status"] == "directed"
    assert p["is_demo_output"] is True
    assert len(p["shots"]) == 6
    assert len(p["strategies"]) == 3
    shot = p["shots"][0]
    assert len(shot["prompts_json"]) == 12
    assert len(shot["action_beats_json"]) == 11
    assert shot["camera_rationale"]["why_camera_moves"]
    assert shot["thumbnail_url"].startswith("/storage/frames/")
    assert len(p["timeline_tracks"]) == 8
    assert p["quality_reviews"][0]["issues"]


def test_shot_edit_lock_and_targeted_assistant():
    p = _directed_project()
    s1, s4 = p["shots"][0], p["shots"][3]
    r = client.patch(f"/api/shots/{s1['id']}", json={"is_locked": True, "approval_status": "approved"})
    assert r.status_code == 200
    assert client.patch(f"/api/shots/{s1['id']}", json={"lens": "50mm"}).status_code == 423
    res = client.post(f"/api/projects/{p['id']}/assistant", json={"command": "Replace the slow zoom in shot 04 with a tracking shot"}).json()
    shots = {s["id"]: s for s in res["project"]["shots"]}
    assert "tracking" in shots[s4["id"]]["camera_movement"].lower()
    assert shots[s1["id"]]["camera_movement"] == s1["camera_movement"]  # untouched


def test_reorder_versions_restore():
    p = _directed_project()
    ids = [s["id"] for s in p["shots"]][::-1]
    p2 = client.post(f"/api/projects/{p['id']}/shots/reorder", json={"shot_ids": ids}).json()
    assert p2["shots"][0]["id"] == ids[0]
    sid = ids[0]
    client.patch(f"/api/shots/{sid}", json={"lens": "135mm"})
    versions = client.get(f"/api/shots/{sid}/versions").json()
    assert len(versions) >= 2
    oldest = versions[-1]
    p3 = client.post(f"/api/shots/{sid}/versions/{oldest['id']}/restore").json()
    assert next(s for s in p3["shots"] if s["id"] == sid)["lens"] == oldest["snapshot"]["lens"]


def test_apply_fix_marks_pending_review():
    p = _directed_project()
    review = p["quality_reviews"][0]
    p2 = client.post(f"/api/projects/{p['id']}/review/apply-fix", json={"review_id": review["id"], "issue_index": 0}).json()
    assert p2["quality_reviews"][0]["issues"][0]["status"] == "applied_pending_review"


def test_exports():
    p = _directed_project()
    for fmt in ("pdf_storyboard", "pdf_brief", "csv_shotlist", "json_project", "txt_prompts", "srt", "vtt", "json_camera", "wav_audio", "project_archive"):
        r = client.post(f"/api/projects/{p['id']}/export", json={"export_format": fmt})
        assert r.status_code == 200, (fmt, r.text)
        assert r.json()["size_bytes"] > 0


def test_provider_key_masked():
    r = client.put("/api/providers/openai", json={"enabled": True, "api_key": "sk-test-1234567890abcd", "default_model": ""})
    assert r.json()["api_key_masked"] == "sk-t...abcd"
    provs = client.get("/api/providers").json()
    assert all("api_key_stored" not in pv for pv in provs)


def test_upload_validation():
    p = client.post("/api/projects", json={"name": "Upload"}).json()
    bad = client.post(f"/api/projects/{p['id']}/assets", files={"file": ("evil.exe", b"MZ", "application/octet-stream")})
    assert bad.status_code == 415

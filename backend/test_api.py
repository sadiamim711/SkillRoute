import os
import tempfile
import unittest
from pathlib import Path

os.environ.update(DB_ENGINE="sqlite", GEMINI_API_KEY="", SESSION_COOKIE_SECURE="0")
import db

db.SQLITE_PATH = Path(tempfile.mkdtemp()) / "test.db"
import app


class ApiTest(unittest.TestCase):
    def test_register_generate_toggle_delete(self):
        client = app.app.test_client()
        self.assertEqual(client.get("/api/roadmaps").status_code, 401)
        user = {"name": "Test", "email": "test@example.com", "password": "secret123"}
        self.assertEqual(client.post("/api/auth/register", json=user).status_code, 201)
        res = client.post("/api/roadmaps/generate", json={"target_role": "Data Analyst"})
        self.assertEqual(res.status_code, 201)
        route = res.get_json()
        module_id = route["phases"][0]["modules"][0]["id"]
        client.patch(f"/api/modules/{module_id}/toggle", json={"is_completed": True})
        saved = client.get(f"/api/roadmaps/{route['id']}").get_json()
        self.assertEqual(saved["stats"]["completed_modules"], 1)
        self.assertEqual(client.delete(f"/api/roadmaps/{route['id']}").status_code, 200)
        self.assertEqual(client.get("/docs").status_code, 200)


if __name__ == "__main__":
    unittest.main()

import json
import unittest
from pathlib import Path
from unittest.mock import patch

import server


class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.example = json.loads(Path("attendance.json").read_text(encoding="utf-8"))

    def test_saved_mode(self):
        self.assertFalse(server.handle("status", {})["ready"])
        with self.assertRaisesRegex(ValueError, "unavailable"):
            server.handle("review", self.example)

    def test_review_contract(self):
        expected = {"findings": self.example["findings"]}
        with patch.object(server, "engine", return_value=json.dumps(expected)) as engine:
            self.assertEqual(server.handle("review", self.example), expected)
            prompt = engine.call_args.args[0]
            self.assertIn(self.example["check"], prompt)
            self.assertTrue(prompt.endswith(self.example["text"]))

    def test_no_findings(self):
        with patch.object(server, "engine", return_value='{"findings":[]}'):
            self.assertEqual(server.handle("review", self.example), {"findings": []})

    def test_truncated_output(self):
        with patch.object(server, "engine", return_value='{"findings":['):
            with self.assertRaisesRegex(ValueError, "malformed"):
                server.handle("review", self.example)

    def test_input_limit(self):
        with patch.object(server, "engine") as engine:
            with self.assertRaisesRegex(ValueError, "shorter"):
                server.handle("review", {"check": "R1", "text": "a" * 16000})
            engine.assert_not_called()

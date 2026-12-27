"""Runs each tool against the stand-in for the API: `python -m unittest discover tests` in this folder."""

import importlib
import sys
import threading
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]

from dify_plugin import Tool
from dify_plugin.errors.tool import ToolProviderCredentialValidationError
from fake_api import ARTICLE, CONNECTOR, KEYWORD, MISSING, PROJECT, RUN, TOKEN, serve

from birchseek_api import client
from provider.birchseek import BirchSeekProvider


def tool_class(name: str) -> type[Tool]:
    module = importlib.import_module(f"tools.{name}")
    return next(
        value for value in vars(module).values()
        if isinstance(value, type) and issubclass(value, Tool) and value is not Tool
    )


class ToolsTest(unittest.TestCase):
    def setUp(self):
        self.server = serve()
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.real_url = client.API_URL
        client.API_URL = f"http://127.0.0.1:{self.server.server_port}/v1/api"
        self.addCleanup(setattr, client, "API_URL", self.real_url)

    def run_tool(self, name: str, token: str = TOKEN, **parameters):
        """The variables and the JSON of the tool."""
        variables, answer = {}, None
        for message in tool_class(name).from_credentials({"api_token": token}).invoke(parameters):
            if message.type.value == "variable":
                variables[message.message.variable_name] = message.message.variable_value
            elif message.type.value == "json":
                answer = message.message.json_object
        return variables, answer

    def sent(self):
        return self.server.seen[-1]

    def refused(self, name: str, **parameters) -> str:
        with self.assertRaises(client.BirchSeekError) as caught:
            self.run_tool(name, **parameters)
        self.assertNotIn(TOKEN, str(caught.exception))
        return str(caught.exception)

    def test_the_address_is_fixed(self):
        self.assertEqual(self.real_url, "https://api.birchseek.com/v1/api")

    def test_credentials(self):
        BirchSeekProvider().validate_credentials({"api_token": f" {TOKEN} "})
        self.assertEqual(self.sent()["path"], "/me")
        for token in ("", "bsk_mcp_wrong"):
            with self.assertRaises(ToolProviderCredentialValidationError):
                BirchSeekProvider().validate_credentials({"api_token": token})

    def test_lists(self):
        self.assertEqual(self.run_tool("list_projects")[1]["projects"][0]["id"], PROJECT)
        self.assertEqual(self.run_tool("list_connectors", project_id=PROJECT)[1]["connectors"][0]["id"], CONNECTOR)
        self.run_tool("list_keywords", project_id=PROJECT, status="approved", limit=10, cursor="")
        self.assertEqual(self.sent()["query"], {"status": "approved", "limit": "10"})
        self.run_tool("list_articles", project_id=f" {PROJECT} ", search="a & b", status=None)
        self.assertEqual(self.sent()["query"], {"search": "a & b"})

    def test_add_keywords(self):
        self.run_tool("add_keywords", project_id=PROJECT, keywords="standing desk\n desk height, standing desk\n\n")
        self.assertEqual(self.sent()["body"], {"phrases": ["standing desk", "desk height"]})
        self.assertIn("has 0", self.refused("add_keywords", project_id=PROJECT, keywords=" \n"))
        self.assertIn("has 501", self.refused("add_keywords", project_id=PROJECT, keywords="\n".join(map(str, range(501)))))

    def test_start_article(self):
        variables, answer = self.run_tool(
            "start_article", project_id=PROJECT, topic="standing desk", opportunity_id="", idempotency_key="run-1"
        )
        self.assertEqual(self.sent()["body"], {"topic": "standing desk"})
        self.assertEqual(self.sent()["headers"]["Idempotency-Key"], "run-1")
        self.assertEqual((variables["run_id"], variables["next_action"], variables["gate"]), (RUN, "wait", ""))
        self.assertTrue(answer["created"])
        self.run_tool("start_article", project_id=PROJECT, opportunity_id=KEYWORD)
        self.assertNotIn("Idempotency-Key", self.sent()["headers"])
        # A run with neither does research first, which costs more.
        count = len(self.server.seen)
        self.refused("start_article", project_id=PROJECT)
        self.refused("start_article", project_id=PROJECT, topic="a", opportunity_id=KEYWORD)
        self.assertEqual(len(self.server.seen), count)

    def test_gates(self):
        variables, _ = self.run_tool("get_run", run_id=RUN)
        self.assertEqual((variables["next_action"], variables["gate"]), ("approve_gate", "brief_approval"))
        self.assertEqual(variables["article_id"], ARTICLE)

        # A gate gets only its own fields.
        self.run_tool("approve_gate", run_id=RUN, gate="brief_approval", connector_id=CONNECTOR, note="Good.")
        self.assertEqual(self.sent()["body"], {"payload": {}, "note": "Good."})
        self.run_tool("approve_gate", run_id=RUN, gate="publish_approval", connector_id=CONNECTOR, publish_date="2027-01-15T09:00:00Z")
        self.assertEqual(self.sent()["body"]["payload"]["publish_date"], "2027-01-15T09:00:00Z")
        self.assertIn("connector_id", self.refused("approve_gate", run_id=RUN, gate="publish_approval"))
        self.assertIn("opportunity_id", self.refused("approve_gate", run_id=RUN, gate="topic_approval"))
        self.assertIn("one of", self.refused("approve_gate", run_id=RUN, gate="../x"))

        self.run_tool("reject_gate", run_id=RUN, gate="draft_review", note="Add prices.")
        self.assertEqual(self.sent()["path"], f"/runs/{RUN}/gates/draft_review/reject")
        self.assertEqual(self.sent()["body"], {"note": "Add prices."})

    def test_get_article(self):
        variables, _ = self.run_tool("get_article", article_id=ARTICLE)
        self.assertEqual(variables, {"title": "Desks", "url": "", "markdown": "# Desks"})
        self.assertEqual(self.run_tool("get_article", article_id=ARTICLE, include_body=False)[0]["markdown"], "")

    def test_errors(self):
        self.assertIn("score 64", self.refused("approve_gate", run_id=RUN, gate="draft_review"))
        self.assertIn("30 seconds", self.refused("approve_gate", run_id=RUN, gate="publish_approval", connector_id=CONNECTOR))
        self.assertIn("not_found", self.refused("get_run", run_id=MISSING))
        self.assertIn("unauthorized", self.refused("list_projects", token="bsk_mcp_wrong"))
        self.assertIn("must be an ID", self.refused("get_run", run_id="../projects"))
        client.API_URL = "http://127.0.0.1:9/v1/api"
        self.assertIn("did not answer", self.refused("list_projects"))

    def test_the_yaml_files(self):
        provider = yaml.safe_load((ROOT / "provider/birchseek.yaml").read_text())
        files = {str(path.relative_to(ROOT)) for path in (ROOT / "tools").glob("*.yaml")}
        self.assertEqual(set(provider["tools"]), files)
        for file in files:
            tool = yaml.safe_load((ROOT / file).read_text())
            self.assertEqual(tool["identity"]["name"], Path(file).stem)
            self.assertTrue((ROOT / tool["extra"]["python"]["source"]).is_file())


if __name__ == "__main__":
    unittest.main()

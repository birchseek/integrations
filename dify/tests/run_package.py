"""Runs a packed plugin with `dify plugin run` and calls each tool.

Usage: run_package.py DIFY_CLI PACKAGE. The stand-in API runs at the address in the package.
"""

import json
import subprocess
import sys

from fake_api import ARTICLE, CONNECTOR, KEYWORD, PROJECT, RUN, TOKEN

CALLS = [
    ("list_projects", {}),
    ("list_connectors", {"project_id": PROJECT}),
    ("list_keywords", {"project_id": PROJECT, "limit": 10}),
    ("add_keywords", {"project_id": PROJECT, "keywords": "standing desk\ndesk height"}),
    ("start_article", {"project_id": PROJECT, "opportunity_id": KEYWORD, "idempotency_key": "run-1"}),
    ("get_run", {"run_id": RUN}),
    ("approve_gate", {"run_id": RUN, "gate": "publish_approval", "connector_id": CONNECTOR, "publish_date": "2027-01-15T09:00:00Z"}),
    ("reject_gate", {"run_id": RUN, "gate": "draft_review", "note": "Add prices."}),
    ("list_articles", {"project_id": PROJECT, "status": "published"}),
    ("get_article", {"article_id": ARTICLE, "include_body": True}),
]
# The API refuses this one, and the text of the refusal must arrive.
REFUSED = ("approve_gate", {"run_id": RUN, "gate": "draft_review"})

process = subprocess.Popen(
    [sys.argv[1], "plugin", "run", sys.argv[2], "-r", "json"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True
)


def call(tool: str, parameters: dict) -> list[dict]:
    request = {
        "invoke_id": tool,
        "type": "tool",
        "action": "invoke_tool",
        "request": {
            "provider": "birchseek", "tool": tool, "tool_parameters": parameters,
            "credentials": {"api_token": TOKEN}, "credential_type": "api-key",
        },
    }
    process.stdin.write(json.dumps(request) + "\n")
    process.stdin.flush()
    answers = []
    for line in process.stdout:
        answer = json.loads(line)
        if answer.get("invoke_id") != tool:
            continue
        if answer["type"] == "plugin_invoke_end":
            break
        answers.append(answer)
        if answer["type"] == "error":
            break
    return answers


try:
    for line in process.stdout:
        if line.startswith("{") and json.loads(line)["type"] == "plugin_ready":
            break
    for tool, parameters in CALLS:
        answers = call(tool, parameters)
        kinds = [answer["response"].get("type") for answer in answers]
        assert "json" in kinds, (tool, answers)
        print(f"ok   {tool}: {', '.join(kinds)}")
    answers = json.dumps(call(*REFUSED))
    assert "content score 64" in answers and TOKEN not in answers, answers
    print("ok   a refused approval gives the failing checks")
finally:
    process.kill()

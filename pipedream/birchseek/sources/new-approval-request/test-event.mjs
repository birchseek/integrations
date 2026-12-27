export default {
  "run": {
    "id": "0199f0c8-1111-7000-8000-000000000003",
    "project_id": "0199f0c8-1111-7000-8000-000000000001",
    "article_id": "0199f0c8-1111-7000-8000-000000000002",
    "status": "awaiting_approval",
    "current_step": "brief_approval",
    "error": null,
    "created_at": "2026-12-01T09:00:00Z",
    "finished_at": null,
  },
  "next_action": {
    "kind": "approve_gate",
    "gate": "brief_approval",
    "step_id": "0199f0c8-1111-7000-8000-000000000006",
    "article_id": "0199f0c8-1111-7000-8000-000000000002",
    "reason": "The brief is ready. Approve as-is, or supply an edited section_plan.",
    "requests": [
      {
        "method": "POST",
        "path": "/v1/api/runs/0199f0c8-1111-7000-8000-000000000003/gates/brief_approval/approve",
      },
    ],
  },
};

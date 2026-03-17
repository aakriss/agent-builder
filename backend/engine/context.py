from typing import Any


class ExecutionContext:
    """Shared state for a single execution run."""

    def __init__(self, input_data: dict, run_id: str | None = None):
        self.input_data = input_data
        self.run_id = run_id
        self.node_outputs: dict[str, Any] = {}
        self.errors: list[str] = []

    def set_output(self, node_id: str, output: Any):
        self.node_outputs[node_id] = output

    def get_output(self, node_id: str) -> Any:
        return self.node_outputs.get(node_id)

    def get_upstream_text(self, node_id: str, incoming: dict[str, list[str]]) -> str:
        upstream_ids = incoming.get(node_id, [])
        parts = [str(self.node_outputs.get(uid, "")) for uid in upstream_ids]
        return " ".join(parts)

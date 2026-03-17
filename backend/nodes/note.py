from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext


class NoteNode(BaseNode):
    node_type = "note"
    display_name = "Note"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        """Notes are visual-only and do not participate in execution."""
        return {"output": "", "skipped": True}

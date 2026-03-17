from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext


class InputNode(BaseNode):
    node_type = "input"
    display_name = "Input"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        variable_name = config.get("variable_name", "input")
        value = context.input_data.get(variable_name, "")
        return {"output": str(value)}


class OutputNode(BaseNode):
    node_type = "output"
    display_name = "Output"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        # Gather upstream outputs — the executor stores all prior node results in context
        # The output node collects the last available upstream result
        parts = []
        for node_id, output in context.node_outputs.items():
            if isinstance(output, dict):
                text = output.get("output", output.get("content", str(output)))
            else:
                text = str(output)
            parts.append(text)
        return {"output": "\n".join(parts) if parts else ""}

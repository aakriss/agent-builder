from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext


class PauseExecutionError(Exception):
    """Raised when a node needs to pause execution and wait for user input.

    Instance B's executor will catch this error and pause the execution run,
    notifying the frontend via WebSocket so the user can provide input.
    """

    def __init__(self, node_id: str, prompt_message: str):
        self.node_id = node_id
        self.prompt_message = prompt_message
        super().__init__(f"Execution paused at node {node_id}: {prompt_message}")


class HumanInputNode(BaseNode):
    node_type = "human_input"
    display_name = "Human Input"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        prompt_message = config.get("prompt_message", "Please provide input:")
        node_id = config.get("node_id", "unknown")

        # TODO: Instance B's executor will catch PauseExecutionError and:
        # 1. Save execution state to DB
        # 2. Send a WebSocket message to the frontend with the prompt
        # 3. When user responds, resume execution with the response injected here
        # For now, raise to signal that execution should pause.
        raise PauseExecutionError(node_id=node_id, prompt_message=prompt_message)

        # When resumed, the executor will re-call execute with the user's
        # response injected into config:
        # user_response = config.get("user_response", "")
        # return {"output": user_response, "paused": False}

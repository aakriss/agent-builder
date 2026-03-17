from abc import ABC, abstractmethod

from backend.engine.context import ExecutionContext


class BaseNode(ABC):
    node_type: str
    display_name: str

    @abstractmethod
    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        ...

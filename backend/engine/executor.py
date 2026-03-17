import asyncio
import logging
import uuid
from collections.abc import AsyncGenerator
from datetime import datetime, timezone
from graphlib import TopologicalSorter

from sqlalchemy.orm import Session

from backend.engine.broadcast import execution_broadcaster
from backend.engine.context import ExecutionContext
from backend.engine.resolver import TemplateResolver
from backend.models.execution import ExecutionRun, ExecutionStep
from backend.nodes import NODE_CLASSES
from backend.schemas.graph import GraphDefinition

logger = logging.getLogger(__name__)


def _get_node_class(node_type: str):
    """Return the node class for a type, or None for unknown."""
    if node_type in NODE_CLASSES:
        return NODE_CLASSES[node_type]
    logger.warning("Unknown node type %r — skipping execution", node_type)
    return None


# ---------------------------------------------------------------------------
# DAG Executor
# ---------------------------------------------------------------------------

class DAGExecutor:
    def __init__(
        self,
        graph_definition: GraphDefinition,
        execution_context: ExecutionContext,
        db_session: Session,
        run: ExecutionRun,
    ):
        self.graph = graph_definition
        self.ctx = execution_context
        self.ctx.run_id = run.id
        self.db = db_session
        self.run = run
        self.resolver = TemplateResolver(self.ctx)

        # Lookup maps
        self._nodes = {n.id: n for n in self.graph.nodes}
        self._deps: dict[str, set[str]] = {}  # node_id -> set of predecessor ids
        self._downstream: dict[str, set[str]] = {}  # node_id -> set of successor ids
        self._failed: set[str] = set()  # nodes that failed or were skipped

        for edge in self.graph.edges:
            self._deps.setdefault(edge.target, set()).add(edge.source)
            self._downstream.setdefault(edge.source, set()).add(edge.target)
        # Ensure every node appears in _deps
        for n in self.graph.nodes:
            self._deps.setdefault(n.id, set())

    async def execute(self) -> AsyncGenerator[dict, None]:
        """Yields SSE event dicts as nodes complete."""

        # Build topological order
        sorter = TopologicalSorter(self._deps)
        sorter.prepare()

        while sorter.is_active():
            ready = sorter.get_ready()
            tasks = []
            for node_id in ready:
                node_schema = self._nodes[node_id]

                # Skip nodes whose upstream has failed
                if self._should_skip(node_id):
                    self._mark_skipped(node_id)
                    sorter.done(node_id)
                    event = self._event(node_id, "skipped")
                    await self._broadcast(event)
                    yield event
                    continue

                tasks.append(self._run_node(node_id, node_schema))

            if tasks:
                results = await asyncio.gather(*tasks, return_exceptions=True)
                for event in results:
                    if isinstance(event, Exception):
                        logger.error("Unexpected executor error: %s", event)
                        continue
                    await self._broadcast(event)
                    yield event
                    sorter.done(event["node_id"])

        # Collect final output from output nodes (already executed via OutputNode class)
        final_output = {}
        for node in self.graph.nodes:
            if node.type == "output":
                out = self.ctx.get_output(node.id)
                if out is not None:
                    content = out.get("output", out) if isinstance(out, dict) else out
                    final_output["result"] = content

        # Update the run record
        self.run.output_data = final_output if final_output else {
            nid: (o.get("output", o) if isinstance(o, dict) else o)
            for nid, o in self.ctx.node_outputs.items()
        }
        has_failures = any(
            nid in self._failed
            for nid in self._nodes
        )
        self.run.status = "failed" if has_failures else "completed"
        self.run.completed_at = datetime.now(timezone.utc)
        self.db.commit()

        complete_event = {
            "event": "execution_complete",
            "data": {
                "run_id": self.run.id,
                "graph_id": self.run.graph_id,
                "parent_run_id": self.run.parent_run_id,
                "status": self.run.status,
                "output_data": self.run.output_data,
            },
        }
        await self._broadcast(complete_event)
        yield complete_event

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    async def _run_node(self, node_id: str, node_schema) -> dict:
        node_cls = _get_node_class(node_schema.type)
        if node_cls is None:
            # Unknown type — treat as no-op
            self.ctx.set_output(node_id, "")
            return self._event(node_id, "completed", duration_ms=0)

        # Create DB step
        step = ExecutionStep(
            id=str(uuid.uuid4()),
            run_id=self.run.id,
            node_id=node_id,
            status="running",
            input_data=node_schema.config,
            started_at=datetime.now(timezone.utc),
        )
        self.db.add(step)
        self.db.commit()

        started = datetime.now(timezone.utc)

        try:
            resolved_config = self.resolver.resolve(node_schema.config)
            node_instance = node_cls()
            result = await node_instance.execute(resolved_config, self.ctx)
            self.ctx.set_output(node_id, result)

            step.output_data = result
            step.status = "completed"
            step.token_usage = result.get("usage") if isinstance(result, dict) else None
        except Exception as e:
            logger.error("Node %s failed: %s", node_id, e)
            step.status = "failed"
            step.error = str(e)
            self.run.error = str(e)
            self._failed.add(node_id)
            self.ctx.errors.append(f"Node {node_id}: {e}")

        ended = datetime.now(timezone.utc)
        step.completed_at = ended
        step.duration_ms = int((ended - started).total_seconds() * 1000)
        self.db.commit()

        return self._event(
            node_id,
            step.status,
            output_preview=self._preview(step.output_data),
            duration_ms=step.duration_ms,
        )

    def _should_skip(self, node_id: str) -> bool:
        """True if any upstream dependency has failed or been skipped."""
        return bool(self._deps.get(node_id, set()) & self._failed)

    def _mark_skipped(self, node_id: str):
        self._failed.add(node_id)
        step = ExecutionStep(
            id=str(uuid.uuid4()),
            run_id=self.run.id,
            node_id=node_id,
            status="skipped",
            input_data={},
            started_at=datetime.now(timezone.utc),
            completed_at=datetime.now(timezone.utc),
            duration_ms=0,
        )
        self.db.add(step)
        self.db.commit()

    # TODO: Loop node handling will be inserted here.
    # Instance C is building loop.py which treats the loop body as a sub-DAG.
    # The executor will need to detect loop nodes and recursively execute
    # the sub-graph for each iteration.

    async def _broadcast(self, event: dict):
        """Broadcast event to orchestrator dashboard listeners."""
        broadcast_event = {
            **event,
            "run_id": self.run.id,
            "graph_id": self.run.graph_id,
            "parent_run_id": self.run.parent_run_id,
        }
        try:
            await execution_broadcaster.broadcast(broadcast_event)
        except Exception as e:
            logger.debug("Broadcast failed (non-critical): %s", e)

    @staticmethod
    def _event(node_id: str, status: str, output_preview: str = "", duration_ms: int = 0) -> dict:
        return {
            "event": "node_status",
            "node_id": node_id,
            "data": {
                "node_id": node_id,
                "status": status,
                "output_preview": output_preview,
                "duration_ms": duration_ms,
            },
        }

    @staticmethod
    def _preview(output_data) -> str:
        if not output_data:
            return ""
        if isinstance(output_data, dict):
            text = output_data.get("content", str(output_data))
        else:
            text = str(output_data)
        return text[:200] if len(text) > 200 else text

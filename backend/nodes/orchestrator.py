import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone

from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext

logger = logging.getLogger(__name__)


class OrchestratorNode(BaseNode):
    node_type = "orchestrator"
    display_name = "Orchestrator"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        task = config.get("task_prompt_template", "")
        decomposition_model = config.get("decomposition_model", "claude-sonnet-4-20250514")
        synthesis_model = config.get("synthesis_model", "claude-sonnet-4-20250514")
        max_parallel = config.get("max_parallel_tasks", 5)
        allowed_ids = config.get("available_subgraph_ids", [])
        synthesis_prompt = config.get("synthesis_prompt", "Synthesize the following results into a coherent response:")
        max_tokens = config.get("max_tokens", 4096)

        # Lazy imports to avoid circular deps
        from backend.database import SessionLocal
        from backend.models.graph import Graph
        from backend.models.execution import ExecutionRun
        from backend.schemas.graph import GraphDefinition
        from backend.engine.executor import DAGExecutor
        from backend.services.claude_client import call_claude

        db = SessionLocal()
        try:
            # 1. Discover available agents
            if allowed_ids:
                agents = db.query(Graph).filter(Graph.id.in_(allowed_ids)).all()
            else:
                agents = db.query(Graph).all()

            if not agents:
                return {"output": "No agents available for orchestration", "error": "No agents found"}

            agent_list = "\n".join(
                f"- ID: {a.id} | Name: {a.name} | Description: {a.description or 'No description'} | Nodes: {len((a.definition or {}).get('nodes', []))}"
                for a in agents
            )

            # 2. Decompose task via LLM
            decompose_prompt = f"""You are an orchestrator that decomposes tasks into subtasks and assigns them to available agents.

Available agents:
{agent_list}

Task: {task}

Respond with a JSON array of subtasks. Each subtask should have:
- "subtask": description of what this agent should do
- "agent_id": the ID of the agent to handle it
- "input_key": the key name for the input data (default: "input")

Only assign subtasks to agents that can handle them based on their description and capabilities.
If no agent is suitable for a subtask, skip it.

Respond ONLY with the JSON array, no other text. Example:
[{{"subtask": "Research the topic", "agent_id": "abc-123", "input_key": "input"}}]"""

            decompose_result = await call_claude(
                decompose_prompt,
                model=decomposition_model,
                max_tokens=max_tokens,
                temperature=0.3,
            )

            # 3. Parse decomposition
            content = decompose_result["content"].strip()
            # Extract JSON from potential markdown code blocks
            if "```" in content:
                content = content.split("```")[1]
                if content.startswith("json"):
                    content = content[4:]
                content = content.strip()

            try:
                subtasks = json.loads(content)
            except json.JSONDecodeError:
                return {
                    "output": f"Failed to parse task decomposition: {content[:500]}",
                    "error": "JSON parse error",
                    "decomposition_raw": content,
                }

            if not isinstance(subtasks, list) or not subtasks:
                return {
                    "output": "No subtasks generated",
                    "decomposition": subtasks,
                }

            # Limit parallel tasks
            subtasks = subtasks[:max_parallel]

            # 4. Execute subtasks in parallel
            async def run_subtask(st: dict) -> dict:
                agent_id = st.get("agent_id", "")
                subtask_desc = st.get("subtask", "")
                input_key = st.get("input_key", "input")

                sub_db = SessionLocal()
                try:
                    graph = sub_db.query(Graph).filter(Graph.id == agent_id).first()
                    if not graph:
                        return {"subtask": subtask_desc, "status": "failed", "error": f"Agent {agent_id} not found"}

                    definition = GraphDefinition.model_validate(graph.definition)
                    sub_input = {input_key: subtask_desc}

                    sub_run = ExecutionRun(
                        id=str(uuid.uuid4()),
                        graph_id=agent_id,
                        parent_run_id=context.run_id,
                        status="running",
                        input_data=sub_input,
                        started_at=datetime.now(timezone.utc),
                    )
                    sub_db.add(sub_run)
                    sub_db.commit()

                    sub_ctx = ExecutionContext(sub_input, run_id=sub_run.id)
                    executor = DAGExecutor(definition, sub_ctx, sub_db, sub_run)

                    async for _ in executor.execute():
                        pass

                    sub_db.refresh(sub_run)
                    output = sub_run.output_data or {}
                    result_text = output.get("result", str(output))

                    return {
                        "subtask": subtask_desc,
                        "agent_id": agent_id,
                        "agent_name": graph.name,
                        "status": sub_run.status,
                        "run_id": sub_run.id,
                        "output": result_text,
                    }
                except Exception as e:
                    logger.error("Subtask failed: %s", e)
                    return {"subtask": subtask_desc, "status": "failed", "error": str(e)}
                finally:
                    sub_db.close()

            results = await asyncio.gather(*[run_subtask(st) for st in subtasks])

            # 5. Synthesize results
            results_text = "\n\n".join(
                f"### {r.get('agent_name', r.get('agent_id', 'Unknown'))} — {r['subtask']}\nStatus: {r['status']}\nOutput: {r.get('output', r.get('error', 'No output'))}"
                for r in results
            )

            synthesis_result = await call_claude(
                f"{synthesis_prompt}\n\nOriginal task: {task}\n\nResults from agents:\n{results_text}",
                model=synthesis_model,
                max_tokens=max_tokens,
                temperature=0.5,
            )

            return {
                "output": synthesis_result["content"],
                "subtasks": results,
                "decomposition_tokens": decompose_result.get("usage"),
                "synthesis_tokens": synthesis_result.get("usage"),
            }
        finally:
            db.close()

import uuid
from datetime import datetime, timezone

from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext


class SubgraphNode(BaseNode):
    node_type = "subgraph"
    display_name = "Subgraph"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        subgraph_id = config.get("subgraph_id", "")
        input_mapping = config.get("input_mapping", {})

        if not subgraph_id:
            return {"output": "", "error": "No subgraph_id provided"}

        # Import here to avoid circular imports
        from backend.database import SessionLocal
        from backend.models.graph import Graph
        from backend.models.execution import ExecutionRun
        from backend.schemas.graph import GraphDefinition
        from backend.engine.executor import DAGExecutor

        db = SessionLocal()
        try:
            graph = db.query(Graph).filter(Graph.id == subgraph_id).first()
            if not graph:
                return {"output": "", "error": f"Subgraph {subgraph_id} not found"}

            definition = GraphDefinition.model_validate(graph.definition)

            # Map inputs from parent context
            sub_input = {}
            for target_key, source_expr in input_mapping.items():
                # source_expr can be a node ID or a literal value
                if source_expr in context.node_outputs:
                    out = context.node_outputs[source_expr]
                    sub_input[target_key] = out.get("output", out) if isinstance(out, dict) else out
                else:
                    sub_input[target_key] = source_expr

            # If no mapping, pass parent input_data
            if not sub_input:
                sub_input = context.input_data

            # Create sub-execution
            sub_ctx = ExecutionContext(sub_input)
            sub_run = ExecutionRun(
                id=str(uuid.uuid4()),
                graph_id=subgraph_id,
                parent_run_id=context.run_id,
                status="running",
                input_data=sub_input,
                started_at=datetime.now(timezone.utc),
            )
            db.add(sub_run)
            db.commit()

            executor = DAGExecutor(definition, sub_ctx, db, sub_run)

            # Run to completion
            async for _ in executor.execute():
                pass

            db.refresh(sub_run)

            # Get the final output
            output = sub_run.output_data or {}
            result_text = output.get("result", str(output))

            return {
                "output": result_text,
                "subgraph_id": subgraph_id,
                "sub_run_id": sub_run.id,
                "sub_status": sub_run.status,
            }
        finally:
            db.close()

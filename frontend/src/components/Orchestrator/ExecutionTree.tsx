import { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  ReactFlowProvider,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import Dagre from '@dagrejs/dagre';

import type { OrchestratorRun } from '../../api/orchestrator';
import { ExecutionRunNode } from './ExecutionRunNode';

const nodeTypes = { executionRun: ExecutionRunNode };

function flattenTree(run: OrchestratorRun, nodes: Node[], edges: Edge[]) {
  nodes.push({
    id: run.id,
    type: 'executionRun',
    position: { x: 0, y: 0 },
    data: {
      label: run.graph_name,
      graphName: run.graph_name,
      status: run.status,
      totalSteps: run.total_steps,
      completedSteps: run.completed_steps,
      startedAt: run.started_at,
      completedAt: run.completed_at,
      hasChildren: run.children.length > 0,
    },
  });

  for (const child of run.children) {
    edges.push({
      id: `${run.id}->${child.id}`,
      source: run.id,
      target: child.id,
      animated: child.status === 'running',
      style: { stroke: child.status === 'running' ? '#eab308' : child.status === 'failed' ? '#ef4444' : '#22c55e' },
    });
    flattenTree(child, nodes, edges);
  }
}

function layoutTree(nodes: Node[], edges: Edge[]): Node[] {
  const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'TB', nodesep: 60, ranksep: 100 });

  nodes.forEach((node) => g.setNode(node.id, { width: 240, height: 100 }));
  edges.forEach((edge) => g.setEdge(edge.source, edge.target));

  Dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    return { ...node, position: { x: pos.x - 120, y: pos.y - 50 } };
  });
}

function ExecutionTreeInner({ tree }: { tree: OrchestratorRun }) {
  const { nodes, edges } = useMemo(() => {
    const n: Node[] = [];
    const e: Edge[] = [];
    flattenTree(tree, n, e);
    const layouted = layoutTree(n, e);
    return { nodes: layouted, edges: e };
  }, [tree]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      minZoom={0.3}
      maxZoom={2}
      className="bg-slate-900"
      proOptions={{ hideAttribution: true }}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
    >
      <Background color="#334155" gap={20} />
      <Controls
        showFitView
        className="!bg-slate-800/90 !border-slate-600/50 !rounded-lg [&>button]:!bg-transparent [&>button]:!border-slate-600/30 [&>button]:!text-slate-400 [&>button:hover]:!bg-slate-700 [&>button:hover]:!text-white [&>button]:!rounded-md"
      />
    </ReactFlow>
  );
}

export function ExecutionTree({ tree }: { tree: OrchestratorRun }) {
  return (
    <ReactFlowProvider>
      <ExecutionTreeInner tree={tree} />
    </ReactFlowProvider>
  );
}

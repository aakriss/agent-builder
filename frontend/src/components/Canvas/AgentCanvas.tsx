import { useCallback, useRef, useEffect, type DragEvent } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useReactFlow,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import Dagre from '@dagrejs/dagre';

import { useGraphStore } from '../../stores/graphStore';
import { LLMQueryNode } from '../Nodes/LLMQueryNode';
import { InputNode } from '../Nodes/InputNode';
import { OutputNode } from '../Nodes/OutputNode';
import { ToolNode } from '../Nodes/ToolNode';
import { ConditionalNode } from '../Nodes/ConditionalNode';
import { HumanInputNode } from '../Nodes/HumanInputNode';
import { LoopNode } from '../Nodes/LoopNode';
import { SubgraphNode } from '../Nodes/SubgraphNode';
import { KnowledgeRetrievalNode } from '../Nodes/KnowledgeRetrievalNode';
import { NoteNode } from '../Nodes/NoteNode';
import { OrchestratorNode } from '../Nodes/OrchestratorNode';
import type { AgentNodeType } from '../../types/graph';

const nodeTypes = {
  llm_query: LLMQueryNode,
  input: InputNode,
  output: OutputNode,
  tool_function: ToolNode,
  conditional: ConditionalNode,
  human_input: HumanInputNode,
  loop: LoopNode,
  subgraph: SubgraphNode,
  knowledge_retrieval: KnowledgeRetrievalNode,
  note: NoteNode,
  orchestrator: OrchestratorNode,
};

function ToolbarButton({ onClick, title, children, disabled }: { onClick: () => void; title: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-600/50 backdrop-blur-sm transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5"
      title={title}
    >
      {children}
    </button>
  );
}

export function AgentCanvas() {
  const rfInstance = useRef<ReactFlowInstance | null>(null);
  const { fitView } = useReactFlow();
  const {
    nodes, edges,
    onNodesChange, onEdgesChange, onConnect,
    addNode, setSelectedNode,
    undo, redo,
    historyIndex, history,
  } = useGraphStore();

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('application/agentnode') as AgentNodeType;
      if (!type || !rfInstance.current) return;

      const position = rfInstance.current.screenToFlowPosition({
        x: e.clientX,
        y: e.clientY,
      });
      addNode(type, position);
    },
    [addNode]
  );

  const handleAutoLayout = useCallback(() => {
    const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: 'LR', nodesep: 80, ranksep: 120 });

    nodes.forEach((node) => {
      g.setNode(node.id, { width: 150, height: 80 });
    });
    edges.forEach((edge) => {
      g.setEdge(edge.source, edge.target);
    });

    Dagre.layout(g);

    const layoutedNodes = nodes.map((node) => {
      const pos = g.node(node.id);
      return {
        ...node,
        position: { x: pos.x - 75, y: pos.y - 40 },
      };
    });

    useGraphStore.getState().setNodes(layoutedNodes);
    setTimeout(() => fitView({ duration: 300 }), 50);
  }, [nodes, edges, fitView]);

  // Keyboard shortcuts for undo/redo
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  return (
    <div className="flex-1 h-full relative">
      {/* Canvas toolbar */}
      <div className="absolute top-3 left-3 z-10 flex gap-1.5">
        <ToolbarButton onClick={handleAutoLayout} title="Auto Layout (LR)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
            <path d="M10 7h4M17 10v4" />
          </svg>
          Layout
        </ToolbarButton>
        <ToolbarButton onClick={() => undo()} title="Undo (Ctrl+Z)" disabled={!canUndo}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 7v6h6" />
            <path d="M3 13a9 9 0 0 1 15.36-6.36" />
          </svg>
        </ToolbarButton>
        <ToolbarButton onClick={() => redo()} title="Redo (Ctrl+Shift+Z)" disabled={!canRedo}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M21 7v6h-6" />
            <path d="M21 13a9 9 0 0 0-15.36-6.36" />
          </svg>
        </ToolbarButton>
        <ToolbarButton onClick={() => fitView({ duration: 300 })} title="Fit to View">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
          </svg>
        </ToolbarButton>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={(instance) => { rfInstance.current = instance; }}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onNodeClick={(_, node) => setSelectedNode(node.id)}
        onPaneClick={() => setSelectedNode(null)}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.05}
        maxZoom={4}
        className="bg-slate-900"
        deleteKeyCode="Delete"
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#334155" gap={20} />
        <Controls
          showFitView={false}
          className="!bg-slate-800/90 !border-slate-600/50 !rounded-lg !shadow-lg [&>button]:!bg-transparent [&>button]:!border-slate-600/30 [&>button]:!text-slate-400 [&>button:hover]:!bg-slate-700 [&>button:hover]:!text-white [&>button]:!rounded-md [&>button]:!transition-colors"
        />
        <MiniMap
          className="!bg-slate-800/90 !border-slate-600/50 !rounded-lg"
          nodeColor={(n) => {
            if (n.type === 'llm_query') return '#8b5cf6';
            if (n.type === 'input') return '#22c55e';
            if (n.type === 'output') return '#3b82f6';
            if (n.type === 'tool_function') return '#f97316';
            if (n.type === 'conditional') return '#d97706';
            if (n.type === 'human_input') return '#ec4899';
            if (n.type === 'knowledge_retrieval') return '#14b8a6';
            if (n.type === 'note') return '#64748b';
            if (n.type === 'orchestrator') return '#e11d48';
            return '#64748b';
          }}
          maskColor="rgba(15, 23, 42, 0.7)"
        />
      </ReactFlow>
    </div>
  );
}

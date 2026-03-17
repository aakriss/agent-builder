import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { ReactFlowProvider } from '@xyflow/react';
import { Header } from '../components/Layout/Header';
import { NodePalette } from '../components/Canvas/NodePalette';
import { AgentCanvas } from '../components/Canvas/AgentCanvas';
import { NodeConfigPanel } from '../components/Panels/NodeConfigPanel';
import { BuilderPanel } from '../components/Panels/BuilderPanel';
import { NodeOutputPanel } from '../components/Panels/NodeOutputPanel';
import { ResizeHandle } from '../components/UI/ResizeHandle';
import { useGraphStore } from '../stores/graphStore';
import { graphsApi } from '../api/graphs';

const MIN_LEFT = 48;
const MAX_LEFT = 400;
const MIN_RIGHT = 200;
const MAX_RIGHT = 600;
const MIN_BOTTOM = 36;
const MAX_BOTTOM_RATIO = 0.65;

export function BuilderPage() {
  const { id } = useParams<{ id: string }>();
  const { graphId, setGraph } = useGraphStore();
  const [leftWidth, setLeftWidth] = useState(224);
  const [rightWidth, setRightWidth] = useState(320);
  const [bottomHeight, setBottomHeight] = useState(220);

  useEffect(() => {
    if (id && id !== graphId) {
      graphsApi.get(id).then((graph) => {
        const def = graph.definition;
        const flowNodes = def.nodes.map((n) => ({
          id: n.id,
          type: n.type,
          position: { x: n.position_x, y: n.position_y },
          data: { label: n.label, config: n.config },
        }));
        const flowEdges = def.edges.map((e) => ({
          id: e.id,
          source: e.source,
          sourceHandle: e.source_handle,
          target: e.target,
          targetHandle: e.target_handle,
        }));
        setGraph(graph.id, graph.name, flowNodes, flowEdges);
      });
    }
  }, [id, graphId, setGraph]);

  const handleLeftResize = useCallback((delta: number) => {
    setLeftWidth((w) => Math.min(MAX_LEFT, Math.max(MIN_LEFT, w + delta)));
  }, []);

  const handleRightResize = useCallback((delta: number) => {
    setRightWidth((w) => Math.min(MAX_RIGHT, Math.max(MIN_RIGHT, w - delta)));
  }, []);

  const handleBottomResize = useCallback((delta: number) => {
    setBottomHeight((h) => {
      const maxBottom = window.innerHeight * MAX_BOTTOM_RATIO;
      return Math.min(maxBottom, Math.max(MIN_BOTTOM, h - delta));
    });
  }, []);

  return (
    <ReactFlowProvider>
      <div className="h-full flex flex-col">
        <Header />
        <div className="flex flex-1 overflow-hidden">
          {/* Left palette */}
          <NodePalette width={leftWidth} />
          <ResizeHandle direction="horizontal" onResize={handleLeftResize} />

          {/* Center */}
          <div className="flex flex-col flex-1 min-w-0 relative">
            <div className="flex-1 min-h-0 relative">
              <AgentCanvas />
              <NodeOutputPanel />
            </div>
            <ResizeHandle direction="vertical" onResize={handleBottomResize} />
            <BuilderPanel height={bottomHeight} />
          </div>

          {/* Right config */}
          <ResizeHandle direction="horizontal" onResize={handleRightResize} />
          <NodeConfigPanel width={rightWidth} />
        </div>
      </div>
    </ReactFlowProvider>
  );
}

import { useEffect, useMemo } from 'react'
import dagre from 'dagre'
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Network } from 'lucide-react'
import { RISK_COLORS } from '../../utils/constants.js'
import { getRiskMeta } from '../../utils/formatters.js'
import { EmptyState } from '../ui/StateViews.jsx'

const NODE_WIDTH = 224
const NODE_HEIGHT = 86

function ServiceImpactNode({ data }) {
  const stateClasses = [
    'impact-node',
    data.isOrigin ? 'origin' : `risk-${data.riskLevel}`,
    data.isHighlighted ? 'highlighted' : '',
    data.isDimmed ? 'dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={stateClasses} title={data.label}>
      {!data.isOrigin ? (
        <Handle
          type="target"
          position={Position.Left}
          style={{
            background: '#60a5fa',
            border: '2px solid #0b1020',
            width: 8,
            height: 8,
          }}
        />
      ) : null}

      <div className="impact-node-tag">
        <span>{data.isOrigin ? 'Changed service' : `Depth ${data.depth}`}</span>
        {!data.isOrigin && data.riskLabel ? (
          <span style={{ color: data.riskColor }}>{data.riskLabel}</span>
        ) : null}
      </div>

      <div className="impact-node-title">{data.label}</div>

      <div className="impact-node-meta">
        {data.isOrigin ? (
          <span>{data.totalImpacted} impacted downstream</span>
        ) : (
          <>
            <span>
              Score <span className="impact-node-score">{data.score ?? '—'}</span>
            </span>
            <span>
              {data.hasTests === true
                ? 'Tested'
                : data.hasTests === false
                  ? 'No tests'
                  : 'Tests n/a'}
            </span>
          </>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        style={{
          background: '#60a5fa',
          border: '2px solid #0b1020',
          width: 8,
          height: 8,
        }}
      />
    </div>
  )
}

const nodeTypes = {
  impactNode: ServiceImpactNode,
}

const buildImpactGraph = (report, selectedService) => {
  if (!report?.changedService) {
    return { nodes: [], edges: [] }
  }

  const impactedList = Array.isArray(report.impactedServices)
    ? report.impactedServices
    : []

  const impactedMap = new Map()
  for (const item of impactedList) {
    if (item?.service) {
      impactedMap.set(item.service, item)
    }
  }

  const nodeNames = new Set([report.changedService])
  const edgePairSet = new Set()
  const rawEdges = []

  // Derive directed edges strictly from persisted impact paths (origin -> ... -> consumer).
  for (const item of impactedList) {
    const path = Array.isArray(item?.path) ? item.path : []
    for (const nodeName of path) {
      if (nodeName) nodeNames.add(nodeName)
    }
    if (item?.service) nodeNames.add(item.service)

    for (let i = 0; i < path.length - 1; i += 1) {
      const source = path[i]
      const target = path[i + 1]
      if (!source || !target || source === target) continue
      const edgeKey = `${source}->${target}`
      if (edgePairSet.has(edgeKey)) continue
      edgePairSet.add(edgeKey)
      rawEdges.push({ source, target, key: edgeKey })
    }
  }

  // Highlight only the selected service and its real path back to changedService.
  const activeNodes = new Set()
  const activeEdges = new Set()
  if (selectedService && impactedMap.has(selectedService)) {
    const selectedItem = impactedMap.get(selectedService)
    const path = Array.isArray(selectedItem?.path) ? selectedItem.path : []
    for (const nodeName of path) activeNodes.add(nodeName)
    for (let i = 0; i < path.length - 1; i += 1) {
      activeEdges.add(`${path[i]}->${path[i + 1]}`)
    }
  }

  const hasSelection = activeNodes.size > 0

  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: 'LR',
    nodesep: 42,
    ranksep: 96,
    marginx: 32,
    marginy: 32,
  })

  for (const name of nodeNames) {
    graph.setNode(name, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }

  for (const edge of rawEdges) {
    graph.setEdge(edge.source, edge.target)
  }

  dagre.layout(graph)

  const nodes = Array.from(nodeNames).map((name) => {
    const position = graph.node(name)
    const isOrigin = name === report.changedService
    const item = impactedMap.get(name)
    const riskMeta = getRiskMeta(item?.risk?.riskLevel)

    return {
      id: name,
      type: 'impactNode',
      position: {
        x: (position?.x || 0) - NODE_WIDTH / 2,
        y: (position?.y || 0) - NODE_HEIGHT / 2,
      },
      draggable: false,
      selectable: true,
      data: {
        label: name,
        isOrigin,
        totalImpacted: report.totalImpacted ?? impactedList.length,
        depth: item?.depth ?? null,
        score: item?.risk?.score ?? null,
        hasTests: item?.risk?.factors?.hasTests,
        riskLevel: riskMeta.key,
        riskLabel: item ? riskMeta.label : null,
        riskColor: riskMeta.color,
        isHighlighted: hasSelection && name === selectedService,
        isDimmed: hasSelection && !activeNodes.has(name),
      },
    }
  })

  const edges = rawEdges.map((edge) => {
    const isActive = hasSelection && activeEdges.has(edge.key)
    const isDimmed = hasSelection && !isActive
    const stroke = isActive ? '#22d3ee' : '#60a5fa'

    return {
      id: edge.key,
      source: edge.source,
      target: edge.target,
      type: 'smoothstep',
      animated: isActive,
      style: {
        stroke,
        strokeWidth: isActive ? 2.5 : 1.75,
        opacity: isDimmed ? 0.25 : 0.9,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: stroke,
        width: 18,
        height: 18,
      },
    }
  })

  return { nodes, edges }
}

function FitViewOnReportChange({ reportKey, nodeCount }) {
  const { fitView } = useReactFlow()

  useEffect(() => {
    if (nodeCount === 0) return undefined
    const frameId = window.requestAnimationFrame(() => {
      fitView({ padding: 0.24, maxZoom: 1.15, duration: 220 })
    })
    return () => window.cancelAnimationFrame(frameId)
  }, [fitView, reportKey, nodeCount])

  return null
}

function ImpactPathGraphInner({ report, selectedService, onSelectService }) {
  const { nodes, edges } = useMemo(
    () => buildImpactGraph(report, selectedService),
    [report, selectedService]
  )

  const impactedCount = Array.isArray(report?.impactedServices)
    ? report.impactedServices.length
    : 0

  if (impactedCount === 0) {
    return (
      <EmptyState
        icon={<Network size={20} />}
        title={`No downstream services impacted by ${report?.changedService || 'this service'}`}
        description="No reverse dependency paths were found for this service in the completed scan. Other discovered services may not depend on it, or static analysis could not link their calls."
      />
    )
  }

  return (
    <div className="graph-canvas-wrap">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => {
          if (node.id === report.changedService) {
            onSelectService?.(null)
          } else {
            onSelectService?.((current) =>
              current === node.id ? null : node.id
            )
          }
        }}
        onPaneClick={() => onSelectService?.(null)}
        fitView
        fitViewOptions={{ padding: 0.24, maxZoom: 1.15 }}
        minZoom={0.25}
        maxZoom={1.75}
        nodesConnectable={false}
        elementsSelectable
        proOptions={{ hideAttribution: false }}
      >
        <Background color="#1e2b40" gap={20} size={1.25} />
        <Controls showInteractive={false} />
        <FitViewOnReportChange
          reportKey={report.changedService}
          nodeCount={nodes.length}
        />
      </ReactFlow>
    </div>
  )
}

export function ImpactPathGraph({ report, selectedService, onSelectService }) {
  return (
    <>
      <ReactFlowProvider>
        <ImpactPathGraphInner
          report={report}
          selectedService={selectedService}
          onSelectService={onSelectService}
        />
      </ReactFlowProvider>

      <div className="graph-legend">
        <div className="legend-items">
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ backgroundColor: '#3b82f6' }}
            />
            Changed service
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ backgroundColor: RISK_COLORS.low }}
            />
            Low
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ backgroundColor: RISK_COLORS.medium }}
            />
            Medium
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ backgroundColor: RISK_COLORS.high }}
            />
            High
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ backgroundColor: RISK_COLORS.critical }}
            />
            Critical
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{ backgroundColor: '#60a5fa', height: 2, width: 16 }}
            />
            Reverse impact path
          </span>
        </div>
        <span className="text-muted">Click a node to highlight its path</span>
      </div>
    </>
  )
}

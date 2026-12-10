"use client";

import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Background, BackgroundVariant, Controls, Handle, MiniMap, Panel, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Connection, type Edge, type Node, type NodeChangeset, type NodeProps } from "@xyflow/react";
import { Check, Loader2, Play, Trash2, X, AlertTriangle, MousePointerClick } from "lucide-react";
import { Badge, Button, Credits, IconButton, Segmented, cn } from "../ui";
import { NODE_ICONS, CATEGORY_TINT } from "../canvas/icons";
import { mutate } from "./Studio";
import { CATEGORY_LABEL, NODE_SPECS, PORT_COLORS, compatiblePort, type NodeCategory } from "@/lib/nodes";
import { addWorkflowNode, connectWorkflowNodes, setProject } from "@/lib/commands";
import { estimate } from "@/lib/cost";
import { planGeneration, runWorkflow } from "@/lib/generation";
import { routeModel, shotNeeds } from "@/lib/router";
import { getStyle } from "@/lib/styles";
import { useUI } from "@/lib/store";
import type { NodeKind, Project, Tier, WorkflowNode, WorkflowNodeData } from "@/lib/types";
import type { GenKind } from "@/lib/cost";

type RFNode = Node<WorkflowNodeData, "kinora">;
const ProjectCtx = createContext<Project | null>(null);
const DND_TYPE = "application/kinora-node";

const toRF = (n: WorkflowNode): RFNode => ({ id: n.id, type: "kinora", position: n.position, data: n.data });

export function CanvasView({ project }: { project: Project }) {
  return (
    <ReactFlowProvider>
      <ProjectCtx.Provider value={project}>
        <Canvas project={project} />
      </ProjectCtx.Provider>
    </ReactFlowProvider>
  );
}

function Canvas({ project }: { project: Project }) {
  const rf = useReactFlow();
  const wrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<RFNode[]>(() => project.graph.nodes.map(toRF));
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const graphRef = useRef(project.graph);
  const selectedNodeId = useUI((s) => s.selection.nodeId);
  const running = project.graph.nodes.some((n) => n.data.status === "running" || n.data.status === "queued");

  // Keep local React Flow state (measurements, selection, drag) in sync with project edits from anywhere.
  useEffect(() => {
    if (graphRef.current === project.graph) return;
    graphRef.current = project.graph;
    setNodes((cur) => {
      const byId = new Map(cur.map((n) => [n.id, n]));
      return project.graph.nodes.map((n) => {
        const c = byId.get(n.id);
        return c ? { ...c, position: c.dragging ? c.position : n.position, data: n.data } : toRF(n);
      });
    });
  }, [project.graph]);

  const kindOf = useCallback((id: string) => project.graph.nodes.find((n) => n.id === id)?.data.kind, [project.graph.nodes]);

  const edges: Edge[] = useMemo(
    () =>
      project.graph.edges.map((e) => {
        const s = kindOf(e.source);
        const t = kindOf(e.target);
        const port = s && t ? compatiblePort(s, t) : null;
        const tStatus = project.graph.nodes.find((n) => n.id === e.target)?.data.status;
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          selected: selectedEdge === e.id,
          animated: tStatus === "running" || tStatus === "queued",
          style: { stroke: port ? PORT_COLORS[port] : undefined, strokeOpacity: selectedEdge === e.id ? 1 : 0.55, strokeWidth: selectedEdge === e.id ? 2.5 : 1.6 },
        };
      }),
    [project.graph, kindOf, selectedEdge],
  );

  const onNodesChange = useCallback(
    (changes: NodeChangeset<RFNode>) => {
      setNodes((cur) => changes.applyTo(cur));
      const removed = changes.getByType("remove").map((c) => c.id);
      if (removed.length) {
        mutate(project.id, (p) => ({
          ...p,
          updatedAt: Date.now(),
          graph: { nodes: p.graph.nodes.filter((n) => !removed.includes(n.id)), edges: p.graph.edges.filter((e) => !removed.includes(e.source) && !removed.includes(e.target)) },
        }));
        useUI.getState().select({});
      }
      for (const c of changes.getByType("select")) {
        if (c.selected) {
          useUI.getState().select({ nodeId: c.id });
          setSelectedEdge(null);
        } else if (useUI.getState().selection.nodeId === c.id) useUI.getState().select({});
      }
    },
    [project.id],
  );

  const commitPositions = useCallback(
    (_: unknown, __: RFNode, dragged: RFNode[]) => {
      const pos = new Map(dragged.map((n) => [n.id, n.position]));
      mutate(project.id, (p) => ({ ...p, updatedAt: Date.now(), graph: { ...p.graph, nodes: p.graph.nodes.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)) } }));
    },
    [project.id],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      try {
        mutate(project.id, (p) => connectWorkflowNodes(p, { source: c.source, target: c.target }));
      } catch (err) {
        useUI.getState().toast({ tone: "warning", title: "Those don't connect", body: err instanceof Error ? err.message : String(err) });
      }
    },
    [project.id],
  );

  const isValidConnection = useCallback(
    (c: Edge | Connection) => {
      if (c.source === c.target) return false;
      const s = kindOf(c.source);
      const t = kindOf(c.target);
      return !!s && !!t && compatiblePort(s, t) !== null;
    },
    [kindOf],
  );

  const addAt = useCallback(
    (kind: NodeKind, position?: { x: number; y: number }) => {
      let id = "";
      mutate(project.id, (p) => {
        const r = addWorkflowNode(p, { kind, position });
        id = r.nodeId;
        return r.project;
      });
      if (id) useUI.getState().select({ nodeId: id });
    },
    [project.id],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const kind = e.dataTransfer.getData(DND_TYPE) as NodeKind;
    if (!kind || !NODE_SPECS[kind]) return;
    const pos = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    addAt(kind, { x: pos.x - 110, y: pos.y - 40 });
  };

  const addAtCenter = (kind: NodeKind) => {
    const r = wrapper.current?.getBoundingClientRect();
    const pos = r ? rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 }) : undefined;
    addAt(kind, pos ? { x: pos.x - 110 + Math.random() * 40, y: pos.y - 40 + Math.random() * 40 } : undefined);
  };

  const runKinds = [...new Set(project.graph.nodes.map((n) => NODE_SPECS[n.data.kind].generates).filter((k): k is GenKind => !!k))];
  const runCost = project.scenes.length ? planGeneration(project, runKinds).total : 0;
  const selectedNode = project.graph.nodes.find((n) => n.id === selectedNodeId);

  return (
    <div className="flex h-full">
      <Palette onAdd={addAtCenter} />
      <div ref={wrapper} className="relative min-w-0 flex-1" onDragOver={(e) => (e.preventDefault(), (e.dataTransfer.dropEffect = "move"))} onDrop={onDrop}>
        <ReactFlow<RFNode, Edge>
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={onNodesChange}
          onNodeDragStop={commitPositions}
          onEdgesChange={(changes) => {
            const removed = changes.getByType("remove").map((c) => c.id);
            if (removed.length) {
              mutate(project.id, (p) => ({ ...p, updatedAt: Date.now(), graph: { ...p.graph, edges: p.graph.edges.filter((e) => !removed.includes(e.id)) } }));
              setSelectedEdge(null);
            }
            for (const c of changes.getByType("select")) if (c.selected) setSelectedEdge(c.id);
          }}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onPaneClick={() => {
            useUI.getState().select({});
            setSelectedEdge(null);
          }}
          defaultViewport={{ x: 48, y: 150, zoom: 0.72 }}
          minZoom={0.25}
          maxZoom={1.6}
          forceColorMode="dark"
          proOptions={{ hideAttribution: true }}
          deleteKeyCode={["Backspace", "Delete"]}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="rgba(255,255,255,0.08)" />
          <Controls showInteractive={false} position="bottom-left" />
          <MiniMap pannable zoomable position="bottom-right" nodeColor={(n) => CATEGORY_TINT[NODE_SPECS[(n.data as WorkflowNodeData).kind].category]} maskColor="rgba(8,8,11,0.7)" style={{ width: 160, height: 100 }} />
          <Panel position="top-left">
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-ink-850/90 p-1.5 pl-3 backdrop-blur">
              <span className="text-[12px] text-fog-400">
                {project.graph.nodes.length} steps · {project.graph.edges.length} connections
              </span>
              <Button variant="primary" size="sm" disabled={running || !project.graph.nodes.length} onClick={() => void runWorkflow(project.id, { source: "user" })}>
                {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                {running ? "Running…" : "Run workflow"}
                {!running && runCost > 0 && <span className="rounded-md bg-black/20 px-1.5 py-0.5 font-mono text-[11px]">{runCost}</span>}
              </Button>
            </div>
          </Panel>
          {project.graph.nodes.length === 0 && (
            <Panel position="top-center" className="!top-1/3">
              <div className="rounded-2xl border border-dashed border-white/15 bg-ink-900/80 px-6 py-5 text-center backdrop-blur">
                <MousePointerClick className="mx-auto h-6 w-6 text-fog-500" />
                <div className="mt-2 text-[14px] font-medium text-fog-100">Drag components here from the left</div>
                <div className="mt-1 text-[12.5px] text-fog-500">Connect outputs to inputs. Only compatible ports snap together.</div>
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>
      {selectedNode && <Inspector project={project} node={selectedNode} />}
    </div>
  );
}

function Palette({ onAdd }: { onAdd: (k: NodeKind) => void }) {
  const groups: NodeCategory[] = ["input", "ai", "finish"];
  return (
    <aside className="h-full w-[232px] shrink-0 overflow-y-auto border-r border-white/[0.05] bg-ink-900/50 px-3 py-4 scroll-thin" aria-label="Components">
      <div className="px-1 text-[13px] font-semibold text-fog-100">Components</div>
      <p className="mb-3 mt-0.5 px-1 text-[11.5px] leading-snug text-fog-500">Drag onto the canvas, or click to add.</p>
      {groups.map((g) => (
        <div key={g} className="mb-4">
          <div className="mb-1.5 px-1 text-[10.5px] font-semibold uppercase tracking-wider text-fog-600">{CATEGORY_LABEL[g]}</div>
          <div className="space-y-1">
            {(Object.values(NODE_SPECS) as (typeof NODE_SPECS)[NodeKind][])
              .filter((s) => s.category === g)
              .map((s) => {
                const Icon = NODE_ICONS[s.kind];
                return (
                  <button
                    key={s.kind}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DND_TYPE, s.kind);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onClick={() => onAdd(s.kind)}
                    title={s.description}
                    className="flex w-full cursor-grab items-center gap-2.5 rounded-xl border border-transparent px-2 py-1.5 text-left transition-colors hover:border-white/[0.07] hover:bg-white/[0.03] active:cursor-grabbing"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: `${CATEGORY_TINT[s.category]}1f` }}>
                      <Icon className="h-3.5 w-3.5" style={{ color: CATEGORY_TINT[s.category] }} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-medium text-fog-100">{s.label}</span>
                      <span className="block truncate text-[11px] text-fog-500">{s.description}</span>
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      ))}
    </aside>
  );
}

function nodeSummary(kind: NodeKind, p: Project): string {
  switch (kind) {
    case "idea":
      return p.logline || p.title;
    case "product":
      return p.slots.find((s) => /product/i.test(s.key))?.value || "Your product + its best benefit";
    case "upload":
      return "Drop a reference photo";
    case "script":
      return `${p.scenes.filter((s) => s.narration.trim()).length} lines · ${Math.round(p.scenes.reduce((a, s) => a + s.durationSec, 0))}s`;
    case "storyboard":
      return `${p.scenes.length} shots`;
    case "character":
      return p.bible.cast.length ? p.bible.cast.map((c) => c.name).join(", ") : "No cast yet";
    case "style":
      return getStyle(p.bible.style.preset).name + (p.bible.style.notes ? ` · ${p.bible.style.notes}` : "");
    case "voice":
      return p.audio.voiceover ? `${p.scenes.filter((s) => s.voice).length}/${p.scenes.filter((s) => s.narration.trim()).length} lines voiced` : "Voiceover off";
    case "music":
      return p.audio.music ? p.audio.music.mood : "Music off";
    case "captions":
      return p.audio.captions ? `${p.audio.captions.replace("-", " ")} style` : "Captions off";
    case "lipsync":
      return "Mouths match dialogue";
    case "translate":
      return "Add a language, keep the voices";
    case "assemble":
      return `${p.scenes.length} clips · ${p.overlays.length} overlays`;
    case "export":
      return `${p.aspect} · MP4 · C2PA`;
    default:
      return "";
  }
}

const KinoraNode = memo(function KinoraNode({ id, data, selected }: NodeProps<RFNode>) {
  const project = useContext(ProjectCtx)!;
  const spec = NODE_SPECS[data.kind];
  const Icon = NODE_ICONS[data.kind];
  const tint = CATEGORY_TINT[spec.category];
  const status = data.status;
  const gen = spec.generates;
  const model = gen ? routeModel(gen, project.settings.tier, project.scenes[0] ? shotNeeds(project.scenes[0], project) : undefined) : null;
  const cost = gen && project.scenes.length ? estimate(project, [gen]).total : 0;
  const thumbs = gen === "image" || gen === "video" ? project.scenes.filter((s) => (gen === "video" ? s.clip : s.keyframe)).slice(0, 4) : [];

  return (
    <div
      className={cn(
        "group relative w-[220px] rounded-2xl border bg-ink-850 shadow-xl shadow-black/40 transition-[border-color,box-shadow]",
        selected ? "border-violet/70 shadow-[0_0_0_4px_rgba(139,124,255,0.15)]" : "border-white/[0.08]",
        status === "running" && "ring-brand",
        status === "failed" && "border-danger/60",
      )}
    >
      {spec.inputs.length > 0 && <Handle type="target" position={Position.Left} className="!h-3 !w-3 !border-2 !border-ink-850" style={{ background: PORT_COLORS[spec.inputs[0]] }} />}
      {spec.outputs.length > 0 && <Handle type="source" position={Position.Right} className="!h-3 !w-3 !border-2 !border-ink-850" style={{ background: PORT_COLORS[spec.outputs[0]] }} />}

      <div className="flex items-center gap-2 px-3 pb-1.5 pt-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: `${tint}22` }}>
          <Icon className="h-3.5 w-3.5" style={{ color: tint }} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold text-fog-50">{data.label}</div>
          {model && <div className="truncate text-[10.5px] text-fog-500">{model.name}</div>}
        </div>
        <StatusDot status={status} />
      </div>
      <div className="line-clamp-2 px-3 text-[11.5px] leading-snug text-fog-400">{nodeSummary(data.kind, project)}</div>
      {thumbs.length > 0 && (
        <div className="mt-2 flex gap-1 px-3">
          {thumbs.map((s) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s.id} src={s.keyframe?.url} alt="" className="h-9 flex-1 rounded-md object-cover" />
          ))}
        </div>
      )}
      <div className="mt-2 flex items-center justify-between border-t border-white/[0.05] px-3 py-1.5">
        <div className="flex gap-1">
          {spec.outputs.map((o) => (
            <span key={o} className="rounded px-1 text-[9.5px] font-medium uppercase tracking-wide" style={{ color: PORT_COLORS[o], background: `${PORT_COLORS[o]}14` }}>
              {o}
            </span>
          ))}
        </div>
        {cost > 0 ? <Credits value={cost} className="text-[10.5px] text-fog-400" /> : data.note ? <span className="text-[10.5px] text-fog-500">{data.note}</span> : <span className="text-[10.5px] text-fog-600">free</span>}
      </div>
      {spec.generates && status !== "running" && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            void runWorkflow(project.id, { fromNodeId: id, source: "user" });
          }}
          className="nodrag absolute -top-3 right-3 hidden items-center gap-1 rounded-full bg-ink-700 px-2 py-0.5 text-[10.5px] text-fog-100 shadow-lg ring-1 ring-white/10 hover:bg-ink-600 group-hover:inline-flex"
        >
          <Play className="h-2.5 w-2.5 fill-current" /> Run from here
        </button>
      )}
    </div>
  );
});

const NODE_TYPES = { kinora: KinoraNode };

function StatusDot({ status }: { status: WorkflowNodeData["status"] }) {
  if (status === "running") return <Loader2 className="h-3.5 w-3.5 animate-spin text-violet" />;
  if (status === "queued") return <span className="h-2 w-2 animate-pulse rounded-full bg-amber" title="Queued" />;
  if (status === "done") return <Check className="h-3.5 w-3.5 text-mint" />;
  if (status === "failed") return <AlertTriangle className="h-3.5 w-3.5 text-danger" />;
  return <span className="h-2 w-2 rounded-full bg-white/15" title="Not run yet" />;
}

function Inspector({ project, node }: { project: Project; node: WorkflowNode }) {
  const spec = NODE_SPECS[node.data.kind];
  const Icon = NODE_ICONS[node.data.kind];
  const gen = spec.generates;
  const cost = gen && project.scenes.length ? estimate(project, [gen]) : null;
  const upstream = project.graph.edges.filter((e) => e.target === node.id).map((e) => project.graph.nodes.find((n) => n.id === e.source)?.data.label).filter(Boolean);
  const downstream = project.graph.edges.filter((e) => e.source === node.id).map((e) => project.graph.nodes.find((n) => n.id === e.target)?.data.label).filter(Boolean);
  const remove = () => {
    mutate(project.id, (p) => ({ ...p, updatedAt: Date.now(), graph: { nodes: p.graph.nodes.filter((n) => n.id !== node.id), edges: p.graph.edges.filter((e) => e.source !== node.id && e.target !== node.id) } }));
    useUI.getState().select({});
  };
  return (
    <aside className="animate-rise h-full w-[290px] shrink-0 overflow-y-auto border-l border-white/[0.05] bg-ink-900/60 p-4 scroll-thin" aria-label="Step inspector">
      <div className="flex items-start gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${CATEGORY_TINT[spec.category]}22` }}>
          <Icon className="h-4 w-4" style={{ color: CATEGORY_TINT[spec.category] }} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-fog-50">{spec.label}</div>
          <div className="text-[12px] leading-snug text-fog-400">{spec.description}</div>
        </div>
        <IconButton label="Close inspector" onClick={() => useUI.getState().select({})}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>

      <div className="mt-4 space-y-3 text-[12.5px]">
        <KV k="Takes in">{spec.inputs.length ? spec.inputs.map((i) => <PortTag key={i} port={i} />) : <span className="text-fog-500">Nothing, it&apos;s a starting point</span>}</KV>
        <KV k="Gives out">{spec.outputs.length ? spec.outputs.map((o) => <PortTag key={o} port={o} />) : <span className="text-fog-500">Final file</span>}</KV>
        <KV k="Connected from">{upstream.length ? upstream.join(", ") : <span className="text-fog-500">Not connected</span>}</KV>
        <KV k="Feeds into">{downstream.length ? downstream.join(", ") : <span className="text-fog-500">Not connected</span>}</KV>
        {node.data.status !== "idle" && (
          <KV k="Last run">
            <Badge tone={node.data.status === "done" ? "mint" : node.data.status === "failed" ? "danger" : "amber"}>{node.data.status}</Badge>
            {node.data.note && <span className="ml-1.5 text-fog-500">{node.data.note}</span>}
          </KV>
        )}
      </div>

      {spec.hasTier && (
        <div className="mt-5">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-fog-500">Quality (whole project)</div>
          <Segmented<Tier>
            size="xs"
            value={project.settings.tier}
            onChange={(v) => mutate(project.id, (p) => setProject(p, { tier: v }))}
            options={[
              { value: "draft", label: "Draft" },
              { value: "balanced", label: "Balanced" },
              { value: "cinematic", label: "Cinematic" },
            ]}
          />
        </div>
      )}

      {cost && (
        <div className="mt-5 rounded-xl border border-white/[0.06] bg-ink-850 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fog-500">This step costs</div>
          {cost.lines.map((l) => (
            <div key={l.label + l.model} className="mt-1.5 flex justify-between text-[12px] text-fog-300">
              <span>
                {l.label} <span className="text-fog-500">· {l.model}</span>
              </span>
              <span className="font-mono">{l.credits}</span>
            </div>
          ))}
          <div className="mt-2 text-[11px] leading-snug text-fog-500">The router picks the best model for each shot at this quality. Failed generations are refunded.</div>
        </div>
      )}

      <div className="mt-5 flex gap-2">
        {gen && (
          <Button size="sm" variant="primary" className="flex-1" onClick={() => void runWorkflow(project.id, { fromNodeId: node.id, source: "user" })}>
            <Play className="h-3.5 w-3.5 fill-current" /> Run from here
          </Button>
        )}
        <Button size="sm" variant="danger" onClick={remove} className={gen ? "" : "flex-1"}>
          <Trash2 className="h-3.5 w-3.5" /> Remove
        </Button>
      </div>
    </aside>
  );
}

function KV({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] text-fog-500">{k}</div>
      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-fog-200">{children}</div>
    </div>
  );
}

function PortTag({ port }: { port: keyof typeof PORT_COLORS }) {
  return (
    <span className="rounded px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide" style={{ color: PORT_COLORS[port], background: `${PORT_COLORS[port]}18` }}>
      {port}
    </span>
  );
}

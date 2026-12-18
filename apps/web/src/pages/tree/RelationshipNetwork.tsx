import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import type { FamilyTree, PersonSummary } from '@/types/api';
import type { TreeLayoutResult } from './treeLayout';
import { generationShort } from '@/utils/format';
import { personMatchesSearch } from './personSearch';
import {
  buildTreeNetwork,
  networkBounds,
  resetTreeNetwork,
  settleTreeNetwork,
  stepTreeNetwork,
  type NetworkPersonNode,
  type NetworkRelationEdge,
  type TreeNetworkModel,
} from './treeNetwork';

interface FocusRequest {
  personId: string;
  nonce: number;
}

export interface RelationshipNetworkHandle {
  fitView: () => void;
  toDataUrl: () => string | null;
}

interface RelationshipNetworkProps {
  tree: FamilyTree;
  layout: TreeLayoutResult;
  branchName: (id?: string) => string;
  generation: number | 'all';
  branchId: string;
  search: string;
  currentPersonId?: string;
  selectedPersonId: string | null;
  peekOpen: boolean;
  focusRequest: FocusRequest | null;
  isFullscreen: boolean;
  exporting: 'png' | 'pdf' | null;
  onSelectPerson: (person: PersonSummary) => void;
  onClearSelection: () => void;
  onFitAll: () => void;
  onToggleFullscreen: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
}

interface ViewTransform {
  scale: number;
  x: number;
  y: number;
  initialized: boolean;
  interacted: boolean;
}

interface DragState {
  nodeId: string | null;
  panning: boolean;
  startX: number;
  startY: number;
  startViewX: number;
  startViewY: number;
  offsetX: number;
  offsetY: number;
  moved: number;
}

interface LiveProps {
  generation: number | 'all';
  branchId: string;
  search: string;
  currentPersonId?: string;
  selectedPersonId: string | null;
  peekOpen: boolean;
  branchName: (id?: string) => string;
  onSelectPerson: (person: PersonSummary) => void;
  onClearSelection: () => void;
  onFitAll: () => void;
}

const GENDER_RING: Record<string, string> = {
  male: '#5c84a5',
  female: '#b97c87',
};

const OTHER_RING = '#918778';
const SELECTED_COLOR = '#d1a75e';

function displayGlyph(person: PersonSummary): string {
  const source = person.givenName || person.fullName;
  return Array.from(source).slice(0, 2).join('');
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const characters = Array.from(text);
  let result = '';
  for (const character of characters) {
    const candidate = `${result}${character}…`;
    if (ctx.measureText(candidate).width > maxWidth) break;
    result += character;
  }
  return result ? `${result}…` : '…';
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  if (value.length !== 6) return hex;
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

export const RelationshipNetwork = forwardRef<
  RelationshipNetworkHandle,
  RelationshipNetworkProps
>(function RelationshipNetwork(
  {
    tree,
    layout,
    branchName,
    generation,
    branchId,
    search,
    currentPersonId,
    selectedPersonId,
    peekOpen,
    focusRequest,
    isFullscreen,
    exporting,
    onSelectPerson,
    onClearSelection,
    onFitAll,
    onToggleFullscreen,
    onExportPng,
    onExportPdf,
  },
  ref,
) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const model = useMemo(() => {
    const next = buildTreeNetwork(tree, layout);
    settleTreeNetwork(next);
    return next;
  }, [tree, layout]);
  const modelRef = useRef<TreeNetworkModel>(model);
  modelRef.current = model;

  const liveRef = useRef<LiveProps>({
    generation,
    branchId,
    search,
    currentPersonId,
    selectedPersonId,
    peekOpen,
    branchName,
    onSelectPerson,
    onClearSelection,
    onFitAll,
  });
  liveRef.current = {
    generation,
    branchId,
    search,
    currentPersonId,
    selectedPersonId,
    peekOpen,
    branchName,
    onSelectPerson,
    onClearSelection,
    onFitAll,
  };

  const viewRef = useRef<ViewTransform>({
    scale: 0,
    x: 0,
    y: 0,
    initialized: false,
    interacted: false,
  });
  const hoverRef = useRef<string | null>(null);
  const darkRef = useRef(false);
  const fitViewRef = useRef<() => void>(() => undefined);
  const fitActiveRef = useRef<() => void>(() => undefined);
  const zoomByRef = useRef<(factor: number) => void>(() => undefined);
  const centerNodeRef = useRef<(personId: string) => void>(() => undefined);

  useEffect(() => {
    const updateTheme = () => {
      darkRef.current = document.body.getAttribute('theme-mode') === 'dark';
    };
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['theme-mode'],
    });
    return () => observer.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      fitView: () => fitViewRef.current(),
      toDataUrl: () => {
        const canvas = canvasRef.current;
        if (!canvas || !canvas.width || !canvas.height) return null;
        const output = document.createElement('canvas');
        output.width = canvas.width;
        output.height = canvas.height;
        const context = output.getContext('2d');
        if (!context) return null;
        const dpr = canvas.width / Math.max(1, canvas.clientWidth);
        context.fillStyle = darkRef.current ? '#101917' : '#f6f5ef';
        context.fillRect(0, 0, output.width, output.height);
        context.fillStyle = darkRef.current
          ? 'rgba(225, 236, 231, 0.07)'
          : 'rgba(37, 54, 51, 0.065)';
        const gap = 26 * dpr;
        for (let x = gap / 2; x < output.width; x += gap) {
          for (let y = gap / 2; y < output.height; y += gap) {
            context.beginPath();
            context.arc(x, y, 0.8 * dpr, 0, Math.PI * 2);
            context.fill();
          }
        }
        context.drawImage(canvas, 0, 0);
        return output.toDataURL('image/png');
      },
    }),
    [],
  );

  useEffect(() => {
    const canvasEl = canvasRef.current;
    const wrapperEl = wrapperRef.current;
    if (!canvasEl || !wrapperEl) return;
    const contextEl = canvasEl.getContext('2d');
    if (!contextEl) return;
    const canvas: HTMLCanvasElement = canvasEl;
    const wrapper: HTMLDivElement = wrapperEl;
    const context: CanvasRenderingContext2D = contextEl;

    let disposed = false;
    let animationFrame = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let physicsFrames = 0;
    const drag: DragState = {
      nodeId: null,
      panning: false,
      startX: 0,
      startY: 0,
      startViewX: 0,
      startViewY: 0,
      offsetX: 0,
      offsetY: 0,
      moved: 0,
    };

    function isActive(person: PersonSummary): boolean {
      const live = liveRef.current;
      if (live.generation !== 'all' && person.generationNo !== live.generation) {
        return false;
      }
      if (live.branchId && person.branchId !== live.branchId) return false;
      if (live.search.trim() && !personMatchesSearch(person, live.search)) {
        return false;
      }
      return true;
    }

    function fitBounds(nodeIds?: Set<string>): void {
      const currentModel = modelRef.current;
      if (!currentModel.nodes.length) return;
      const bounds = networkBounds(currentModel, nodeIds);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 2 || height < 2) return;
      const padding = width < 620 ? 40 : 68;
      const usableWidth = Math.max(80, width - padding * 2);
      const usableHeight = Math.max(80, height - padding * 2);
      const scale = Math.max(
        0.32,
        Math.min(
          1.18,
          usableWidth / Math.max(1, bounds.maxX - bounds.minX),
          usableHeight / Math.max(1, bounds.maxY - bounds.minY),
        ),
      );
      const centerX = (bounds.minX + bounds.maxX) / 2;
      const centerY = (bounds.minY + bounds.maxY) / 2;
      viewRef.current = {
        scale,
        x: width / 2 - centerX * scale,
        y: height / 2 - centerY * scale,
        initialized: true,
        interacted: false,
      };
      draw();
    }

    function fitActiveNodes(): void {
      const activeIds = new Set(
        modelRef.current.nodes
          .filter((node) => isActive(node.person))
          .map((node) => node.id),
      );
      fitBounds(activeIds.size ? activeIds : undefined);
    }

    function zoomAt(x: number, y: number, factor: number): void {
      const view = viewRef.current;
      const nextScale = Math.max(0.3, Math.min(3, view.scale * factor));
      if (Math.abs(nextScale - view.scale) < 0.0001) return;
      const ratio = nextScale / view.scale;
      view.x = x - (x - view.x) * ratio;
      view.y = y - (y - view.y) * ratio;
      view.scale = nextScale;
      view.interacted = true;
      draw();
    }

    function zoomCenter(factor: number): void {
      zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, factor);
    }

    function centerOnPerson(personId: string): void {
      const node = modelRef.current.nodes.find((candidate) => candidate.id === personId);
      if (!node) return;
      const view = viewRef.current;
      const peekWidth =
        liveRef.current.peekOpen && window.innerWidth > 760 ? 330 : 0;
      const width = Math.max(200, canvas.clientWidth - peekWidth);
      const height = canvas.clientHeight;
      const scale = Math.max(view.scale, 1.05);
      view.scale = scale;
      view.x = width / 2 - node.x * scale;
      view.y = height / 2 - node.y * scale;
      view.initialized = true;
      view.interacted = true;
      draw();
    }

    function initialView(): void {
      const live = liveRef.current;
      const current =
        modelRef.current.nodes.find(
          (node) =>
            node.id === live.currentPersonId || node.id === live.selectedPersonId,
        ) ?? null;
      if (canvas.clientWidth < 620 && current) {
        viewRef.current = {
          scale: 0.88,
          x: canvas.clientWidth / 2 - current.x * 0.88,
          y: canvas.clientHeight / 2 - current.y * 0.88,
          initialized: true,
          interacted: true,
        };
        draw();
        return;
      }
      fitBounds();
    }

    fitViewRef.current = () => fitBounds();
    fitActiveRef.current = fitActiveNodes;
    zoomByRef.current = zoomCenter;
    centerNodeRef.current = centerOnPerson;

    function localPoint(event: PointerEvent | WheelEvent): { x: number; y: number } {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function screenToWorld(x: number, y: number): { x: number; y: number } {
      const view = viewRef.current;
      return {
        x: (x - view.x) / (view.scale || 1),
        y: (y - view.y) / (view.scale || 1),
      };
    }

    function hitNode(x: number, y: number): NetworkPersonNode | null {
      const nodes = modelRef.current.nodes;
      for (let index = nodes.length - 1; index >= 0; index -= 1) {
        const node = nodes[index]!;
        const insideCircle =
          Math.hypot(x - node.x, y - node.y) <= node.radius + 5;
        const labelHalfWidth =
          Math.max(54, Array.from(node.person.fullName).length * 12) / 2 + 8;
        const insideLabel =
          Math.abs(x - node.x) <= labelHalfWidth &&
          y >= node.y + node.radius + 2 &&
          y <= node.y + node.radius + 44;
        if (insideCircle || insideLabel) return node;
      }
      return null;
    }

    function updateCursor(x: number, y: number): void {
      const world = screenToWorld(x, y);
      const node = hitNode(world.x, world.y);
      const nextHover = node?.id ?? null;
      if (hoverRef.current !== nextHover) {
        hoverRef.current = nextHover;
        draw();
      }
      canvas.style.cursor = 'grab';
    }

    function handlePointerDown(event: PointerEvent): void {
      if (event.button !== 0) return;
      event.preventDefault();
      const point = localPoint(event);
      const world = screenToWorld(point.x, point.y);
      const node = hitNode(world.x, world.y);
      drag.moved = 0;
      drag.startX = point.x;
      drag.startY = point.y;
      drag.startViewX = viewRef.current.x;
      drag.startViewY = viewRef.current.y;
      drag.nodeId = node?.id ?? null;
      drag.panning = !node;
      if (node) {
        node.dragging = true;
        node.vx = 0;
        node.vy = 0;
        drag.offsetX = node.x - world.x;
        drag.offsetY = node.y - world.y;
        canvas.style.cursor = 'grabbing';
      } else {
        canvas.style.cursor = 'grabbing';
      }
      canvas.setPointerCapture(event.pointerId);
    }

    function handlePointerMove(event: PointerEvent): void {
      const point = localPoint(event);
      drag.moved = Math.max(
        drag.moved,
        Math.hypot(point.x - drag.startX, point.y - drag.startY),
      );
      if (drag.nodeId) {
        const node = modelRef.current.nodes.find(
          (candidate) => candidate.id === drag.nodeId,
        );
        if (node) {
          const world = screenToWorld(point.x, point.y);
          node.x = world.x + drag.offsetX;
          node.y = world.y + drag.offsetY;
          node.vx = 0;
          node.vy = 0;
          physicsFrames = 120;
        }
        return;
      }
      if (drag.panning) {
        viewRef.current.x = drag.startViewX + (point.x - drag.startX);
        viewRef.current.y = drag.startViewY + (point.y - drag.startY);
        viewRef.current.interacted = true;
        return;
      }
      updateCursor(point.x, point.y);
    }

    function finishPointer(event: PointerEvent): void {
      const node = drag.nodeId
        ? modelRef.current.nodes.find((candidate) => candidate.id === drag.nodeId)
        : null;
      if (node) {
        node.dragging = false;
        node.vx = 0;
        node.vy = 0;
        if (drag.moved < 5) {
          liveRef.current.onSelectPerson(node.person);
        } else {
          physicsFrames = 90;
        }
      } else if (drag.panning && drag.moved < 5) {
        liveRef.current.onClearSelection();
      }
      drag.nodeId = null;
      drag.panning = false;
      drag.moved = 0;
      canvas.style.cursor = 'grab';
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    }

    function handleWheel(event: WheelEvent): void {
      event.preventDefault();
      const point = localPoint(event);
      const factor = Math.exp(-event.deltaY * 0.0014);
      zoomAt(point.x, point.y, factor);
    }

    function handlePointerLeave(): void {
      hoverRef.current = null;
      canvas.style.cursor = 'grab';
      draw();
    }

    function resize(): void {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!viewRef.current.initialized) {
        initialView();
      } else if (!viewRef.current.interacted) {
        fitViewRef.current();
      }
      draw();
    }

    function drawEdge(
      ctx: CanvasRenderingContext2D,
      edge: NetworkRelationEdge,
      source: NetworkPersonNode,
      target: NetworkPersonNode,
      alpha: number,
      highlighted: boolean,
      dark: boolean,
    ): void {
      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / distance;
      const ny = dy / distance;
      const startX = source.x + nx * (source.radius + 3);
      const startY = source.y + ny * (source.radius + 3);
      const endX = target.x - nx * (target.radius + 3);
      const endY = target.y - ny * (target.radius + 3);
      const lineAlpha = Math.max(0, Math.min(1, alpha));

      ctx.save();
      ctx.globalAlpha = lineAlpha;
      ctx.strokeStyle = edge.color;
      ctx.lineWidth = highlighted ? edge.width + 0.9 : edge.width;
      ctx.lineCap = 'round';
      if (highlighted) {
        ctx.strokeStyle = hexToRgba(edge.color, 0.22);
        ctx.lineWidth = edge.width + 6;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.strokeStyle = edge.color;
        ctx.lineWidth = edge.width + 0.9;
      }
      if (edge.dashed) ctx.setLineDash(edge.inactive ? [3, 5] : [6, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      if (edge.directed) {
        const arrowSize = 7.5;
        const arrowAngle = 0.36;
        const tipX = target.x - nx * (target.radius + 2);
        const tipY = target.y - ny * (target.radius + 2);
        ctx.fillStyle = edge.color;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(
          tipX - Math.cos(Math.atan2(ny, nx) - arrowAngle) * arrowSize,
          tipY - Math.sin(Math.atan2(ny, nx) - arrowAngle) * arrowSize,
        );
        ctx.lineTo(
          tipX - Math.cos(Math.atan2(ny, nx) + arrowAngle) * arrowSize,
          tipY - Math.sin(Math.atan2(ny, nx) + arrowAngle) * arrowSize,
        );
        ctx.closePath();
        ctx.fill();
      }

      const screenDistance = distance * viewRef.current.scale;
      if (screenDistance > 48 && viewRef.current.scale > 0.48) {
        const midX = (source.x + target.x) / 2;
        const midY = (source.y + target.y) / 2;
        ctx.font = '9.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        const textWidth = ctx.measureText(edge.label).width;
        const padding = 5;
        const boxWidth = textWidth + padding * 2;
        const boxHeight = 17;
        ctx.fillStyle = dark
          ? 'rgba(20, 29, 26, 0.9)'
          : 'rgba(250, 248, 241, 0.94)';
        ctx.strokeStyle = hexToRgba(edge.color, 0.35);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.roundRect(
          midX - boxWidth / 2,
          midY - boxHeight / 2,
          boxWidth,
          boxHeight,
          5,
        );
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = edge.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(edge.label, midX, midY + 0.5);
      }
      ctx.restore();
    }

    function drawNode(
      ctx: CanvasRenderingContext2D,
      node: NetworkPersonNode,
      options: {
        active: boolean;
        matched: boolean;
        selected: boolean;
        hovered: boolean;
        current: boolean;
        dark: boolean;
      },
    ): void {
      const { active, matched, selected, hovered, current, dark } = options;
      const person = node.person;
      const deceased = person.lifeStatus === 'deceased';
      const ring = GENDER_RING[person.gender] ?? OTHER_RING;
      const palette = dark
        ? {
            nodeFill: '#1c2926',
            glyph: '#f0e8d9',
            name: '#e8e0d1',
            sub: '#9daaa4',
            shadow: 'rgba(0, 0, 0, 0.45)',
          }
        : {
            nodeFill: '#fbf8f0',
            glyph: '#27342f',
            name: '#26332f',
            sub: '#7d8983',
            shadow: 'rgba(31, 52, 45, 0.2)',
          };
      const dimAlpha = active ? 1 : 0.18;
      const baseAlpha = dimAlpha * (deceased ? 0.68 : 1);

      ctx.save();
      ctx.globalAlpha = selected ? 1 : baseAlpha;

      if (selected) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius + 8, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(SELECTED_COLOR, 0.75);
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (hovered && !selected) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(ring, 0.5);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(node.x + 1.2, node.y + 2.4, node.radius + 1, 0, Math.PI * 2);
      ctx.fillStyle = palette.shadow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.fillStyle = palette.nodeFill;
      ctx.fill();
      ctx.strokeStyle = matched ? SELECTED_COLOR : ring;
      ctx.lineWidth = selected ? 2.6 : 2;
      if (deceased) ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius - 5, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(ring, 0.35);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      if (current) {
        ctx.beginPath();
        ctx.arc(
          node.x + node.radius * 0.68,
          node.y - node.radius * 0.68,
          4,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = '#3da77c';
        ctx.fill();
        ctx.strokeStyle = palette.nodeFill;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = palette.glyph;
      ctx.font = '600 13px "Noto Serif SC", "Songti SC", "STSong", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayGlyph(person), node.x, node.y + 1);

      const name = person.fullName;
      ctx.font = '600 12px "Noto Serif SC", "Songti SC", "STSong", serif';
      ctx.fillStyle = palette.name;
      ctx.textBaseline = 'top';
      ctx.fillText(
        truncateText(ctx, name, 112),
        node.x,
        node.y + node.radius + 8,
      );

      const branch = liveRef.current.branchName(person.branchId);
      const meta = [
        generationShort(person.generationNo),
        branch || '未分家支',
        current ? '我' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      ctx.font = '9px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = palette.sub;
      ctx.fillText(
        truncateText(ctx, meta, 128),
        node.x,
        node.y + node.radius + 24,
      );
      ctx.restore();
    }

    function draw(): void {
      const currentModel = modelRef.current;
      const view = viewRef.current;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      if (!currentModel.nodes.length || !view.initialized) return;

      const dark = darkRef.current;
      const nodeById = new Map(
        currentModel.nodes.map((node) => [node.id, node]),
      );
      const live = liveRef.current;
      const selectedId = live.selectedPersonId;
      const keyword = live.search.trim();
      const activeMap = new Map(
        currentModel.nodes.map((node) => [node.id, isActive(node.person)]),
      );

      context.save();
      context.translate(view.x, view.y);
      context.scale(view.scale, view.scale);

      for (const edge of currentModel.edges) {
        const source = nodeById.get(edge.sourceId);
        const target = nodeById.get(edge.targetId);
        if (!source || !target) continue;
        const sourceActive = activeMap.get(source.id) ?? true;
        const targetActive = activeMap.get(target.id) ?? true;
        let alpha = sourceActive || targetActive ? 0.7 : 0.13;
        if (edge.inactive) alpha *= 0.58;
        const highlighted =
          Boolean(selectedId) &&
          (edge.sourceId === selectedId || edge.targetId === selectedId);
        if (selectedId && !highlighted) alpha *= 0.45;
        if (highlighted) alpha = 0.96;
        drawEdge(
          context,
          edge,
          source,
          target,
          alpha,
          highlighted,
          dark,
        );
      }

      for (const node of currentModel.nodes) {
        const selected = node.id === selectedId;
        const matched = Boolean(
          keyword && personMatchesSearch(node.person, keyword),
        );
        drawNode(context, node, {
          active: activeMap.get(node.id) ?? true,
          matched,
          selected,
          hovered: hoverRef.current === node.id,
          current: node.person.id === live.currentPersonId,
          dark,
        });
      }

      context.restore();
    }

    function frame(): void {
      if (disposed) return;
      const needsPhysics =
        physicsFrames > 0 ||
        modelRef.current.nodes.some((node) => node.dragging);
      if (needsPhysics) {
        stepTreeNetwork(modelRef.current);
        if (physicsFrames > 0) physicsFrames -= 1;
      }
      draw();
      animationFrame = window.requestAnimationFrame(frame);
    }

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrapper);
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    resize();
    animationFrame = window.requestAnimationFrame(frame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', finishPointer);
      canvas.removeEventListener('pointercancel', finishPointer);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('wheel', handleWheel);
    };
  }, []);

  useEffect(() => {
    if (generation === 'all') return;
    const timer = window.setTimeout(() => fitActiveRef.current(), 80);
    return () => window.clearTimeout(timer);
  }, [generation]);

  useEffect(() => {
    const focusNonce = focusRequest?.nonce;
    const focusPersonId = focusRequest?.personId;
    if (!focusNonce || !focusPersonId) return;
    const frame = window.requestAnimationFrame(() => {
      centerNodeRef.current(focusPersonId);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusRequest?.nonce, focusRequest?.personId]);

  return (
    <div className="tree-network" ref={wrapperRef}>
      <canvas
        className="tree-network__canvas"
        ref={canvasRef}
        role="img"
        aria-label="人物关系网。圆点代表成员，亲子与配偶关系用连线表示；拖拽节点移动，滚轮缩放，拖动空白处平移，点击成员查看简介。"
      />
      <div className="tree-network__panel">
        <span>
          <strong>{model.nodes.length}</strong> 位成员 ·{' '}
          <strong>{model.edges.length}</strong> 条关系
        </span>
        <button
          type="button"
          onClick={() => {
            liveRef.current.onFitAll();
            fitViewRef.current();
          }}
        >
          查看全谱
        </button>
        <i className="tree-network__divider" aria-hidden />
        <button type="button" onClick={() => resetTreeNetworkLayout()}>
          重置布局
        </button>
        <i className="tree-network__divider" aria-hidden />
        <button
          type="button"
          onClick={onExportPng}
          disabled={Boolean(exporting)}
        >
          {exporting === 'png' ? '导出中…' : 'PNG'}
        </button>
        <button
          type="button"
          onClick={onExportPdf}
          disabled={Boolean(exporting)}
        >
          {exporting === 'pdf' ? '生成中…' : 'PDF'}
        </button>
        <button type="button" onClick={onToggleFullscreen}>
          {isFullscreen ? '退出全屏' : '全屏'}
        </button>
      </div>
      <div className="tree-network__zoom" role="group" aria-label="关系网缩放">
        <button
          type="button"
          aria-label="放大关系网"
          title="放大"
          onClick={() => zoomByRef.current(1.22)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="缩小关系网"
          title="缩小"
          onClick={() => zoomByRef.current(1 / 1.22)}
        >
          −
        </button>
        <button
          type="button"
          className="tree-network__fit"
          onClick={() => fitViewRef.current()}
        >
          适应
        </button>
      </div>
      <div className="tree-network__legend">
        <span>
          <i className="is-male" /> 男
        </span>
        <span>
          <i className="is-female" /> 女
        </span>
        <span>
          <i className="is-deceased" /> 已故
        </span>
        <span className="tree-network__legend-line">
          <i className="is-parent" /> 亲子
        </span>
        <span className="tree-network__legend-line">
          <i className="is-spouse" /> 配偶
        </span>
        <span className="tree-network__hint">
          拖拽节点 · 滚轮缩放 · 拖动画布
        </span>
      </div>
    </div>
  );

  function resetTreeNetworkLayout(): void {
    resetTreeNetwork(modelRef.current);
    settleTreeNetwork(modelRef.current, 90);
    viewRef.current.interacted = false;
    fitViewRef.current();
  }
});

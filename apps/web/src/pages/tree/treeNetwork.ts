import type {
  FamilyTree,
  ParentChildEdge,
  PersonSummary,
  SpouseEdge,
} from '@/types/api';
import { findPersonAnchor, type TreeLayoutResult } from './treeLayout';

export const NETWORK_WORLD_WIDTH = 1600;
export const NETWORK_WORLD_HEIGHT = 1000;
export const NETWORK_NODE_RADIUS = 23;

const NODE_MARGIN = 52;
const LABEL_SPACE = 58;

const PARENT_ROLE_META: Record<
  ParentChildEdge['parentRole'],
  { label: string; color: string; width: number }
> = {
  father: { label: '父', color: '#5e7fa0', width: 1.55 },
  mother: { label: '母', color: '#ad7882', width: 1.55 },
  parent: { label: '亲', color: '#82796b', width: 1.4 },
  adoptive: { label: '养', color: '#8a7756', width: 1.35 },
  step: { label: '继', color: '#9b8264', width: 1.25 },
  guardian: { label: '护', color: '#6d8b78', width: 1.25 },
};

const SPOUSE_STATUS_META: Record<
  SpouseEdge['status'],
  { label: string; color: string }
> = {
  married: { label: '配偶', color: '#9b8354' },
  divorced: { label: '离异', color: '#8b8b86' },
  widowed: { label: '丧偶', color: '#8c7a6d' },
  unknown: { label: '婚姻', color: '#958d7d' },
};

export interface NetworkPersonNode {
  id: string;
  person: PersonSummary;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  radius: number;
  dragging: boolean;
}

export type NetworkEdgeKind = 'parent' | 'spouse';

export interface NetworkRelationEdge {
  id: string;
  kind: NetworkEdgeKind;
  sourceId: string;
  targetId: string;
  label: string;
  color: string;
  directed: boolean;
  dashed: boolean;
  inactive: boolean;
  width: number;
}

export interface TreeNetworkModel {
  nodes: NetworkPersonNode[];
  edges: NetworkRelationEdge[];
  width: number;
  height: number;
}

export interface TreeNetworkBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function hashOffset(value: string, salt: number): number {
  let hash = salt;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return ((hash % 1000) / 1000 - 0.5) * 2;
}

/**
 * Build a person-level relationship graph from the same FamilyTree snapshot
 * used by the generational canvas. Positions start from the family layout so
 * related people appear close together before the force simulation settles.
 */
export function buildTreeNetwork(
  tree: FamilyTree,
  layout: TreeLayoutResult,
): TreeNetworkModel {
  const persons: PersonSummary[] = [];
  const seen = new Set<string>();
  for (const unit of layout.units) {
    for (const member of unit.members) {
      if (seen.has(member.id)) continue;
      seen.add(member.id);
      persons.push(member);
    }
  }
  if (!persons.length) {
    return {
      nodes: [],
      edges: [],
      width: NETWORK_WORLD_WIDTH,
      height: NETWORK_WORLD_HEIGHT,
    };
  }

  const anchors = persons.map((person) => {
    const anchor = findPersonAnchor(layout, person.id);
    if (anchor) return anchor;
    return {
      x: layout.width / 2 + hashOffset(person.id, 17) * 120,
      y: layout.height / 2 + hashOffset(person.id, 43) * 90,
    };
  });
  const minAnchorX = Math.min(...anchors.map((anchor) => anchor.x));
  const maxAnchorX = Math.max(...anchors.map((anchor) => anchor.x));
  const minAnchorY = Math.min(...anchors.map((anchor) => anchor.y));
  const maxAnchorY = Math.max(...anchors.map((anchor) => anchor.y));
  const spanX = Math.max(1, maxAnchorX - minAnchorX);
  const spanY = Math.max(1, maxAnchorY - minAnchorY);
  const scale = Math.min(
    (NETWORK_WORLD_WIDTH - NODE_MARGIN * 2) / spanX,
    (NETWORK_WORLD_HEIGHT - NODE_MARGIN * 2 - LABEL_SPACE) / spanY,
    1.35,
  );
  const centerX = NETWORK_WORLD_WIDTH / 2;
  const centerY = NETWORK_WORLD_HEIGHT / 2;
  const midX = (minAnchorX + maxAnchorX) / 2;
  const midY = (minAnchorY + maxAnchorY) / 2;

  const nodes: NetworkPersonNode[] = persons.map((person, index) => {
    const anchor = anchors[index]!;
    const x =
      centerX +
      (anchor.x - midX) * scale +
      hashOffset(person.id, 11) * 10;
    const y =
      centerY +
      (anchor.y - midY) * scale +
      hashOffset(person.id, 29) * 10;
    return {
      id: person.id,
      person,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      radius: NETWORK_NODE_RADIUS,
      dragging: false,
    };
  });
  const nodeById = new Map(nodes.map((node) => [node.id, node]));

  const edges: NetworkRelationEdge[] = [];
  const parentSeen = new Set<string>();
  for (const edge of tree.parentChild) {
    if (!nodeById.has(edge.parentId) || !nodeById.has(edge.childId)) continue;
    const key = `${edge.parentId}|${edge.childId}|${edge.parentRole}`;
    if (parentSeen.has(key)) continue;
    parentSeen.add(key);
    const meta = PARENT_ROLE_META[edge.parentRole] ?? PARENT_ROLE_META.parent;
    edges.push({
      id: `parent:${edge.id}`,
      kind: 'parent',
      sourceId: edge.parentId,
      targetId: edge.childId,
      label: meta.label,
      color: meta.color,
      directed: true,
      dashed: Boolean(edge.status && edge.status !== 'active'),
      inactive: Boolean(edge.status && edge.status !== 'active'),
      width: meta.width,
    });
  }

  const spouseSeen = new Set<string>();
  for (const edge of tree.spouses) {
    if (!nodeById.has(edge.personAId) || !nodeById.has(edge.personBId)) continue;
    const pair = [edge.personAId, edge.personBId].sort().join('|');
    if (spouseSeen.has(pair)) continue;
    spouseSeen.add(pair);
    const meta = SPOUSE_STATUS_META[edge.status] ?? SPOUSE_STATUS_META.unknown;
    edges.push({
      id: `spouse:${edge.id}`,
      kind: 'spouse',
      sourceId: edge.personAId,
      targetId: edge.personBId,
      label: meta.label,
      color: meta.color,
      directed: false,
      dashed: edge.status === 'divorced',
      inactive: edge.status === 'divorced',
      width: 1.4,
    });
  }

  return {
    nodes,
    edges,
    width: NETWORK_WORLD_WIDTH,
    height: NETWORK_WORLD_HEIGHT,
  };
}

/** One deterministic force step. Kept separate so it can be unit-tested. */
export function stepTreeNetwork(model: TreeNetworkModel): void {
  const { nodes, edges, width, height } = model;
  const centerX = width / 2;
  const centerY = height / 2;

  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i]!;
    for (let j = i + 1; j < nodes.length; j += 1) {
      const b = nodes[j]!;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distance = Math.hypot(dx, dy);
      if (distance < 1) {
        dx = (hashOffset(`${a.id}:${b.id}`, 7) || 0.5) * 2;
        dy = (hashOffset(`${b.id}:${a.id}`, 13) || 0.5) * 2;
        distance = Math.hypot(dx, dy) || 1;
      }
      const nx = dx / distance;
      const ny = dy / distance;
      const repulsion = 10500 / (distance * distance);
      if (!a.dragging) {
        a.vx -= nx * repulsion;
        a.vy -= ny * repulsion;
      }
      if (!b.dragging) {
        b.vx += nx * repulsion;
        b.vy += ny * repulsion;
      }
      const minDistance = a.radius + b.radius + 36;
      if (distance < minDistance) {
        const push = (minDistance - distance) * 0.045;
        if (!a.dragging) {
          a.vx -= nx * push;
          a.vy -= ny * push;
        }
        if (!b.dragging) {
          b.vx += nx * push;
          b.vy += ny * push;
        }
      }
    }
  }

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  for (const edge of edges) {
    const a = nodeById.get(edge.sourceId);
    const b = nodeById.get(edge.targetId);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const ideal = edge.kind === 'spouse' ? 158 : 188;
    const force = (distance - ideal) * 0.0062;
    const nx = dx / distance;
    const ny = dy / distance;
    if (!a.dragging) {
      a.vx += nx * force;
      a.vy += ny * force;
    }
    if (!b.dragging) {
      b.vx -= nx * force;
      b.vy -= ny * force;
    }
  }

  for (const node of nodes) {
    if (node.dragging) {
      node.vx = 0;
      node.vy = 0;
      continue;
    }
    node.vx += (centerX - node.x) * 0.0017;
    node.vy += (centerY - node.y) * 0.0017;
    node.vx *= 0.87;
    node.vy *= 0.87;
    node.vx = Math.max(-3.8, Math.min(3.8, node.vx));
    node.vy = Math.max(-3.8, Math.min(3.8, node.vy));
    node.x += node.vx;
    node.y += node.vy;
    node.x = Math.max(
      node.radius + NODE_MARGIN,
      Math.min(width - node.radius - NODE_MARGIN, node.x),
    );
    node.y = Math.max(
      node.radius + NODE_MARGIN,
      Math.min(height - node.radius - NODE_MARGIN - LABEL_SPACE, node.y),
    );
  }
}

/** Warm up the layout before the first paint so the graph does not explode. */
export function settleTreeNetwork(model: TreeNetworkModel, iterations = 150): void {
  for (let index = 0; index < iterations; index += 1) {
    stepTreeNetwork(model);
  }
  for (const node of model.nodes) {
    node.vx = 0;
    node.vy = 0;
  }
}

export function resetTreeNetwork(model: TreeNetworkModel): void {
  for (const node of model.nodes) {
    node.x = node.homeX;
    node.y = node.homeY;
    node.vx = 0;
    node.vy = 0;
    node.dragging = false;
  }
}

export function networkBounds(
  model: TreeNetworkModel,
  nodeIds?: Set<string>,
): TreeNetworkBounds {
  const nodes = nodeIds
    ? model.nodes.filter((node) => nodeIds.has(node.id))
    : model.nodes;
  if (!nodes.length) {
    return { minX: 0, minY: 0, maxX: model.width, maxY: model.height };
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const node of nodes) {
    minX = Math.min(minX, node.x - node.radius - 44);
    minY = Math.min(minY, node.y - node.radius - 18);
    maxX = Math.max(maxX, node.x + node.radius + 44);
    maxY = Math.max(maxY, node.y + node.radius + 48);
  }
  return { minX, minY, maxX, maxY };
}

import { nativeSqrtApprox, storeChoppedFloat32 } from '../../util/math';
import { runtimePerformanceMonitor } from '../../util/RuntimePerformanceMonitor';
import { NodeHeap } from './pathFinder/NodeHeap';
import type { PathFinderNode } from './pathFinder/PathFinder';
import { pathDirection } from './NativePathFinishing';
import type { NativePathCell } from './NativeThreatPath';

const directions = [0.001, 0.005, 0.002, 0.006, 0.003, 0.007, 0.004, 0.008].map(Math.fround);

/** Cost for a clear compass move after Foot admits the cell (entry class zero). */
export function nativeClearPathStepCost(direction: number): number {
  return storeChoppedFloat32(1 + directions[direction]);
}

export function nativePathNodeCosts(parent: number, edge: number, cell: NativePathCell, goal: NativePathCell) {
  const dx = ((goal.rx << 16) >> 16) - ((cell.rx << 16) >> 16);
  const dy = ((goal.ry << 16) >> 16) - ((cell.ry << 16) >> 16);
  const remaining = nativeSqrtApprox((Math.imul(dx, dx) + Math.imul(dy, dy)) | 0);
  const g = storeChoppedFloat32(parent + edge);
  return { g, f: storeChoppedFloat32(g + remaining), remaining };
}

interface CellRecord<Node> {
  node: Node;
  parent?: CellRecord<Node>;
  g: number;
  remaining: number;
  fScore: number;
  heapIndex: number;
}

/** 0x00429A90's clear-cell frontier, using the game's layered passability graph. */
export function findNativePathCells<Data extends { tile: NativePathCell }>(
  start: PathFinderNode<string, Data>, target: PathFinderNode<string, Data>, maxExpandedNodes: number,
  admits: (node: Data) => boolean, onDiscover?: (node: Data) => void,
): PathFinderNode<string, Data>[] {
  type Node = PathFinderNode<string, Data>;
  type Record = CellRecord<Node>;
  runtimePerformanceMonitor.increment('pathFinderSearches');
  const open = new NodeHeap<Record>();
  const closed = new Set([start.id]);
  const goal = target.data.tile;
  let current: Record | undefined = {
    node: start, g: 0, fScore: 0, remaining: nativePathNodeCosts(0, 0, start.data.tile, goal).remaining, heapIndex: -1,
  };
  let nearest = current;
  const limit = Math.min(0xfff7, maxExpandedNodes);
  let expanded = 0;
  for (; current && expanded < limit; expanded++) {
    if (current.node.id === target.id) {
      nearest = current;
      break;
    }
    let held: Record | undefined;
    const from = current.node.data.tile;
    const neighbors: Node[][] = [];
    for (const node of current.node.neighbors) {
      if (closed.has(node.id)) continue;
      const direction = pathDirection(from, node.data.tile);
      (neighbors[direction === -1 ? 8 : direction] ??= []).push(node);
    }
    for (let direction = 0; direction < neighbors.length; direction++) {
      for (const node of neighbors[direction] ?? []) {
        if (closed.has(node.id) || !admits(node.data)) continue;
        const tile = node.data.tile;
        const edge = direction === 8
          ? Math.max(Math.abs(tile.rx - from.rx), Math.abs(tile.ry - from.ry))
          : nativeClearPathStepCost(direction);
        const { f, g, remaining } = nativePathNodeCosts(current.g, edge, tile, goal);
        const record = { node, parent: current, g, remaining, fScore: f, heapIndex: -1 };
        closed.add(node.id);
        onDiscover?.(node.data);
        if (node.id !== target.id && record.remaining < nearest.remaining) nearest = record;
        if (!held) held = record;
        else if (record.fScore < held.fScore) {
          open.push(held);
          held = record;
        } else open.push(record);
      }
    }
    const root = open.peek();
    if (!held) current = open.pop();
    else if (root && root.fScore <= held.fScore) {
      open.data[0] = held;
      open.setNodeId(held, 0);
      open.down(0);
      current = root;
    } else current = held;
  }
  runtimePerformanceMonitor.increment('pathExpandedNodes', expanded);
  const path: Node[] = [];
  for (let record: Record | undefined = nearest; record; record = record.parent) path.push(record.node);
  return path;
}

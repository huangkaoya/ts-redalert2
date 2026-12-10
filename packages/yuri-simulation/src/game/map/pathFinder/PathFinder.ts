import { NodeHeap } from './NodeHeap';
import { makeSearchStatePool } from './SearchStatePool';
import { runtimePerformanceMonitor } from '../../../util/RuntimePerformanceMonitor';
import type { GraphNeighbors } from '../../../util/Graph';

export interface PathFinderNode<Id, Data> {
  id: Id;
  data: Data;
  neighbors: GraphNeighbors<PathFinderNode<Id, Data>>;
}

export interface PathFinderGraph<Id, Data> {
  getNode(id: Id): PathFinderNode<Id, Data> | undefined;
}

export interface PathFinderSearchState<Id, Data> {
  node: PathFinderNode<Id, Data>;
  parent: PathFinderSearchState<Id, Data> | undefined;
  closed: boolean;
  open: number;
  distanceToSource: number;
  fScore: number;
  heapIndex: number;
}

export interface PathFinderOptions<Id, Data> {
  bestEffort?: boolean;
  maxExpandedNodes?: number;
  heuristic?: (
    node: PathFinderNode<Id, Data>,
    target: PathFinderNode<Id, Data>,
    state?: PathFinderSearchState<Id, Data>,
  ) => number;
  distance?: (from: PathFinderNode<Id, Data>, to: PathFinderNode<Id, Data>) => number;
  excludedNodes?: (data: Data) => boolean;
}

export interface PathFinderResult<Id, Data> {
  find(fromId: Id, toId: Id): PathFinderNode<Id, Data>[];
}

type PathFinderFactory = <Id, Data>(
  graph: PathFinderGraph<Id, Data>,
  options?: PathFinderOptions<Id, Data>,
) => PathFinderResult<Id, Data>;

function defaultHeuristic<Id, Data>(
  _node: PathFinderNode<Id, Data>,
  _target: PathFinderNode<Id, Data>,
  _state?: PathFinderSearchState<Id, Data>,
): number {
  return 0;
}

function defaultDistance<Id, Data>(_from: PathFinderNode<Id, Data>, _to: PathFinderNode<Id, Data>): number {
  return 1;
}

function buildPath<Id, Data>(state: PathFinderSearchState<Id, Data>): PathFinderNode<Id, Data>[] {
  const path = [state.node];
  let parent = state.parent;
  for (; parent; ) (path.push(parent.node), (parent = parent.parent));
  return path;
}

let __export_PathFinder: PathFinderFactory;
__export_PathFinder = function <Id, Data>(
  graph: PathFinderGraph<Id, Data>,
  options: PathFinderOptions<Id, Data> = {},
): PathFinderResult<Id, Data> {
  const bestEffort = options.bestEffort;
  const maxExpandedNodes = options.maxExpandedNodes || Number.POSITIVE_INFINITY;
  const heuristic = options.heuristic ?? defaultHeuristic<Id, Data>;
  const distance = options.distance ?? defaultDistance<Id, Data>;
  const excludedNodes = options.excludedNodes;
  const statePool = makeSearchStatePool<PathFinderNode<Id, Data>>();
  return {
    find(fromId: Id, toId: Id): PathFinderNode<Id, Data>[] {
      let expandedNodes = 0;
      runtimePerformanceMonitor.increment('pathFinderSearches');
      try {
        const fromNode = graph.getNode(fromId);
        if (!fromNode) throw new Error('fromId is not defined in this graph: ' + fromId);
        const targetNode = graph.getNode(toId);
        if (!targetNode) throw new Error('toId is not defined in this graph: ' + toId);
        const target = targetNode;
        if (fromNode === target) return [];
        statePool.reset();
        const states = new Map<Id, PathFinderSearchState<Id, Data>>();
        const heap = new NodeHeap<PathFinderSearchState<Id, Data>>();
        const initialState = statePool.createNewState(fromNode);
        if (
          (states.set(fromId, initialState),
          (initialState.fScore = excludedNodes?.(target.data)
            ? Number.POSITIVE_INFINITY
            : heuristic(fromNode, target)),
          !Number.isFinite(initialState.fScore) && fromNode.neighbors.has(target))
        )
          return [];
        ((initialState.distanceToSource = 0), heap.push(initialState), (initialState.open = 1));
        let currentState: PathFinderSearchState<Id, Data> | undefined;
        let bestState = initialState;
        for (; 0 < heap.length; ) {
          currentState = heap.pop();
          if (currentState!.node === target) return buildPath(currentState!);
          if ((expandedNodes++, expandedNodes > maxExpandedNodes)) break;
          ((currentState!.closed = !0), currentState!.node.neighbors.forEach(visitNeighbor));
        }
        return bestEffort ? buildPath(bestState) : [];

        function visitNeighbor(neighborNode: PathFinderNode<Id, Data>): void {
          let neighborState = states.get(neighborNode.id);
          if (!neighborState) {
            neighborState = statePool.createNewState(neighborNode);
            states.set(neighborNode.id, neighborState);
          }
          if (neighborState.closed) return;
          if (0 === neighborState.open) (heap.push(neighborState), (neighborState.open = 1));
          const nextDistance = excludedNodes?.(neighborNode.data)
            ? Number.POSITIVE_INFINITY
            : currentState!.distanceToSource + distance(currentState!.node, neighborNode);
          if (nextDistance >= neighborState.distanceToSource) return;
          ((neighborState.parent = currentState),
            (neighborState.distanceToSource = nextDistance),
            (neighborState.fScore = excludedNodes?.(target.data)
              ? Number.POSITIVE_INFINITY
              : nextDistance + heuristic(neighborState.node, target, neighborState)),
            neighborState.fScore - neighborState.distanceToSource < bestState.fScore - bestState.distanceToSource &&
              (bestState = neighborState),
            heap.updateItem(neighborState.heapIndex));
        }
      } finally {
        runtimePerformanceMonitor.increment('pathExpandedNodes', expandedNodes);
      }
    },
  };
};
export { __export_PathFinder as PathFinder };

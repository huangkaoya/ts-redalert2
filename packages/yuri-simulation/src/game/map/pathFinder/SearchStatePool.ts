export interface HeapSearchState {
  fScore: number;
  heapIndex: number;
}

export interface SearchStatePool<Node> {
  createNewState(node: Node): s<Node>;
  reset(): void;
}

let __export_makeSearchStatePool: <Node>() => SearchStatePool<Node>;
let __export_NodeSearchState: typeof s;

__export_makeSearchStatePool = function <Node>(): SearchStatePool<Node> {
  let nextStateIndex = 0;
  const reusableStates: s<Node>[] = [];
  return {
    createNewState(node: Node): s<Node> {
      let state = reusableStates[nextStateIndex];
      if (state)
        ((state.node = node),
          (state.parent = undefined),
          (state.closed = false),
          (state.open = 0),
          (state.distanceToSource = Number.POSITIVE_INFINITY),
          (state.fScore = Number.POSITIVE_INFINITY),
          (state.heapIndex = -1));
      else ((state = new s(node)), (reusableStates[nextStateIndex] = state));
      nextStateIndex++;
      return state;
    },
    reset(): void {
      nextStateIndex = 0;
    },
  };
};

class s<Node> implements HeapSearchState {
  node: Node;
  parent: s<Node> | undefined;
  closed: boolean;
  open: number;
  distanceToSource: number;
  fScore: number;
  heapIndex: number;

  constructor(node: Node) {
    ((this.node = node),
      (this.closed = false),
      (this.open = 0),
      (this.distanceToSource = Number.POSITIVE_INFINITY),
      (this.fScore = Number.POSITIVE_INFINITY),
      (this.heapIndex = -1));
  }
};
export { __export_makeSearchStatePool as makeSearchStatePool, __export_NodeSearchState as NodeSearchState };

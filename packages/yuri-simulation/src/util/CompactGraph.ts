import type { GraphLike, GraphNeighbors, GraphNode } from './Graph';

const NO_SLOT = 0xffffffff;
const EDGE_CHUNK_SHIFT = 12;
const EDGE_CHUNK_SIZE = 1 << EDGE_CHUNK_SHIFT;
const EDGE_CHUNK_MASK = EDGE_CHUNK_SIZE - 1;

/**
 * A fixed ID registry shared by the terrain's passability graphs. Graphs own
 * their node membership and insertion order; this registry owns neither.
 */
export class CompactGraphIndex<TId> {
  private readonly slots = new Map<TId, number>();
  private readonly ids: TId[] = [];

  constructor(ids: Iterable<TId>) {
    for (const id of ids) {
      if (this.slots.has(id)) continue;
      if (this.ids.length >= NO_SLOT) throw new Error('Compact graph index exceeds its numeric slot range');
      this.slots.set(id, this.ids.length);
      this.ids.push(id);
    }
  }

  get size(): number { return this.ids.length; }
  getSlot(id: TId): number | undefined { return this.slots.get(id); }
  getId(slot: number): TId { return this.ids[slot]; }
}

interface EdgeChunk {
  readonly targets: Uint32Array;
  readonly next: Uint32Array;
  readonly orders: Float64Array;
}

/**
 * Ordered adjacency with numeric targets. An edge's insertion order is kept
 * separately from its reusable slot so a live iterator survives deletions,
 * clear(), and delete/re-add exactly as a Set iterator does.
 */
class EdgePool {
  private readonly chunks: EdgeChunk[] = [];
  private allocated = 0;
  private freeHead = NO_SLOT;
  private insertionOrder = 0;
  active = 0;

  add(target: number): number {
    if (this.insertionOrder === Number.MAX_SAFE_INTEGER) throw new Error('Compact graph edge insertion order exhausted');
    let slot: number;
    if (this.freeHead !== NO_SLOT) {
      slot = this.freeHead;
      this.freeHead = this.next(slot);
    } else {
      if (this.allocated === NO_SLOT) throw new Error('Compact graph edge pool exhausted');
      slot = this.allocated++;
      if ((slot & EDGE_CHUNK_MASK) === 0) {
        this.chunks.push({
          targets: new Uint32Array(EDGE_CHUNK_SIZE),
          next: new Uint32Array(EDGE_CHUNK_SIZE),
          orders: new Float64Array(EDGE_CHUNK_SIZE),
        });
      }
    }
    const chunk = this.chunk(slot);
    const offset = slot & EDGE_CHUNK_MASK;
    chunk.targets[offset] = target;
    chunk.next[offset] = NO_SLOT;
    chunk.orders[offset] = ++this.insertionOrder;
    this.active++;
    return slot;
  }

  remove(slot: number): void {
    this.setNext(slot, this.freeHead);
    this.freeHead = slot;
    this.active--;
  }

  target(slot: number): number { return this.chunk(slot).targets[slot & EDGE_CHUNK_MASK]; }
  next(slot: number): number { return this.chunk(slot).next[slot & EDGE_CHUNK_MASK]; }
  order(slot: number): number { return this.chunk(slot).orders[slot & EDGE_CHUNK_MASK]; }
  setNext(slot: number, next: number): void { this.chunk(slot).next[slot & EDGE_CHUNK_MASK] = next; }

  get allocatedBytes(): number { return this.chunks.length * EDGE_CHUNK_SIZE * 16; }
  get allocatedSlots(): number { return this.allocated; }

  private chunk(slot: number): EdgeChunk { return this.chunks[slot >>> EDGE_CHUNK_SHIFT]; }
}

export interface CompactGraphStorageStats {
  readonly nodes: number;
  readonly registrySlots: number;
  readonly nodeOrderBytes: number;
  readonly edgePoolBytes: number;
  readonly allocatedEdgeSlots: number;
  readonly activeDirectedEdges: number;
  readonly nodeHandleSlots: number;
  readonly referencedRemovedNodes: number;
}

/**
 * Terrain-specific graph storage. The original generic Graph keeps its Map
 * and Set implementation. Links here require current nodes of this graph;
 * this prevents an expired node handle from referring to a replacement node.
 */
export class CompactGraph<TId, TData> implements GraphLike<TId, TData> {
  private readonly nodes: Array<CompactGraphNode<TId, TData> | undefined>;
  private readonly nextNode: Uint32Array;
  private readonly previousNode: Uint32Array;
  private readonly referencedNodes: Array<CompactGraphNode<TId, TData> | undefined> = [];
  private readonly freeNodeHandles: number[] = [];
  readonly edges = new EdgePool();
  private head = NO_SLOT;
  private tail = NO_SLOT;
  private count = 0;
  private nodeInsertionOrder = 0;
  private nodeMutation = 0;

  constructor(readonly index: CompactGraphIndex<TId>) {
    this.nodes = new Array(index.size);
    this.nextNode = new Uint32Array(index.size);
    this.previousNode = new Uint32Array(index.size);
  }

  addNode(id: TId, data: TData): CompactGraphNode<TId, TData> {
    const slot = this.index.getSlot(id);
    if (slot === undefined) throw new Error('Cannot add an ID outside the compact graph registry: ' + String(id));
    let node = this.nodes[slot];
    if (node) {
      node.data = data;
      return node;
    }
    if (this.nodeInsertionOrder === Number.MAX_SAFE_INTEGER) throw new Error('Compact graph node insertion order exhausted');
    const handle = this.freeNodeHandles.pop() ?? this.referencedNodes.length;
    if (handle === NO_SLOT) throw new Error('Compact graph node handle pool exhausted');
    node = new CompactGraphNode(this, slot, handle, data, ++this.nodeInsertionOrder);
    this.referencedNodes[handle] = node;
    this.nodes[slot] = node;
    this.previousNode[slot] = this.tail;
    this.nextNode[slot] = NO_SLOT;
    if (this.tail === NO_SLOT) this.head = slot;
    else this.nextNode[this.tail] = slot;
    this.tail = slot;
    this.count++;
    this.nodeMutation++;
    return node;
  }

  removeNode(id: TId): boolean {
    const node = this.getNode(id);
    if (!node) return false;
    node.deleteLinks();
    const slot = node.slot;
    const previous = this.previousNode[slot];
    const next = this.nextNode[slot];
    if (previous === NO_SLOT) this.head = next;
    else this.nextNode[previous] = next;
    if (next === NO_SLOT) this.tail = previous;
    else this.previousNode[next] = previous;
    this.nodes[slot] = undefined;
    this.releaseUnreferencedNode(node);
    this.count--;
    this.nodeMutation++;
    return true;
  }

  hasNode(id: TId): boolean { return this.getNode(id) !== undefined; }
  getNode(id: TId): CompactGraphNode<TId, TData> | undefined {
    const slot = this.index.getSlot(id);
    return slot === undefined ? undefined : this.nodes[slot];
  }
  getNodeCount(): number { return this.count; }

  forEachNode(callback: (node: CompactGraphNode<TId, TData>) => void): void {
    let slot = this.head;
    while (slot !== NO_SLOT) {
      const node = this.currentNodeAt(slot);
      const mutation = this.nodeMutation;
      callback(node);
      if (mutation === this.nodeMutation) slot = this.nextNode[slot];
      else {
        slot = this.head;
        while (slot !== NO_SLOT && this.currentNodeAt(slot).order <= node.order) slot = this.nextNode[slot];
      }
    }
  }

  clear(): void {
    this.forEachNode((node) => node.deleteLinks());
    this.forEachNode((node) => {
      this.nodes[node.slot] = undefined;
      this.releaseUnreferencedNode(node);
    });
    this.head = this.tail = NO_SLOT;
    this.count = 0;
    this.nodeMutation++;
  }

  getStorageStats(): CompactGraphStorageStats {
    return {
      nodes: this.count,
      registrySlots: this.index.size,
      nodeOrderBytes: this.nextNode.byteLength + this.previousNode.byteLength,
      edgePoolBytes: this.edges.allocatedBytes,
      allocatedEdgeSlots: this.edges.allocatedSlots,
      activeDirectedEdges: this.edges.active,
      nodeHandleSlots: this.referencedNodes.length,
      referencedRemovedNodes: this.referencedNodes.length - this.freeNodeHandles.length - this.count,
    };
  }

  isCurrent(node: CompactGraphNode<TId, TData>): boolean { return node.graph === this && this.nodes[node.slot] === node; }

  isReferenced(node: CompactGraphNode<TId, TData>): boolean {
    return node.graph === this && this.referencedNodes[node.handle] === node;
  }

  private currentNodeAt(slot: number): CompactGraphNode<TId, TData> {
    const node = this.nodes[slot];
    if (!node) throw new Error('Compact graph node order refers to a removed node');
    return node;
  }

  nodeAt(handle: number): CompactGraphNode<TId, TData> {
    const node = this.referencedNodes[handle];
    if (!node) throw new Error('Compact graph edge refers to a released node handle');
    return node;
  }

  releaseUnreferencedNode(node: CompactGraphNode<TId, TData>): void {
    if (!this.isCurrent(node) && !node.incomingReferences && this.isReferenced(node)) {
      this.referencedNodes[node.handle] = undefined;
      this.freeNodeHandles.push(node.handle);
    }
  }
}

class CompactNeighborIterator<TId, TData> implements IterableIterator<CompactGraphNode<TId, TData>> {
  private started = false;
  private finished = false;
  private mutation = 0;
  private nextSlot = NO_SLOT;
  private order = 0;

  constructor(private readonly node: CompactGraphNode<TId, TData>) {}

  next(): IteratorResult<CompactGraphNode<TId, TData>> {
    if (this.finished) return { done: true, value: undefined };
    const edges = this.node.graph.edges;
    let slot: number;
    if (!this.started) {
      this.started = true;
      slot = this.node.head;
    } else if (this.mutation === this.node.mutation) slot = this.nextSlot;
    else {
      slot = this.node.head;
      while (slot !== NO_SLOT && edges.order(slot) <= this.order) slot = edges.next(slot);
    }
    if (slot === NO_SLOT) {
      this.finished = true;
      return { done: true, value: undefined };
    }
    this.order = edges.order(slot);
    this.nextSlot = edges.next(slot);
    this.mutation = this.node.mutation;
    return { done: false, value: this.node.graph.nodeAt(edges.target(slot)) };
  }

  [Symbol.iterator](): IterableIterator<CompactGraphNode<TId, TData>> { return this; }
}

class CompactNeighborEntryIterator<TId, TData> implements IterableIterator<[CompactGraphNode<TId, TData>, CompactGraphNode<TId, TData>]> {
  private readonly values: CompactNeighborIterator<TId, TData>;

  constructor(node: CompactGraphNode<TId, TData>) { this.values = new CompactNeighborIterator(node); }

  next(): IteratorResult<[CompactGraphNode<TId, TData>, CompactGraphNode<TId, TData>]> {
    const result = this.values.next();
    return result.done ? { done: true, value: undefined } : { done: false, value: [result.value, result.value] };
  }

  [Symbol.iterator](): IterableIterator<[CompactGraphNode<TId, TData>, CompactGraphNode<TId, TData>]> { return this; }
}

/** One wrapper per node: it also provides the ordered neighbor collection. */
export class CompactGraphNode<TId, TData> implements GraphNode<TId, TData>, GraphNeighbors<CompactGraphNode<TId, TData>> {
  head = NO_SLOT;
  private tail = NO_SLOT;
  private count = 0;
  mutation = 0;
  incomingReferences = 0;

  constructor(readonly graph: CompactGraph<TId, TData>, readonly slot: number, readonly handle: number, public data: TData, readonly order: number) {}

  get id(): TId { return this.graph.index.getId(this.slot); }
  get neighbors(): this { return this; }
  get size(): number { return this.count; }

  addLink(node: GraphNode<TId, TData>): void {
    const target = this.requireCurrent(node);
    this.add(target);
    if (target !== this) target.add(this);
  }

  removeLink(node: GraphNode<TId, TData>): void {
    this.delete(node);
    if (node instanceof CompactGraphNode && node.graph === this.graph) node.delete(this);
  }

  deleteLinks(): void {
    for (const target of this) target.delete(this);
    this.clear();
  }

  add(node: GraphNode<TId, TData>): this {
    const target = this.requireCurrent(node);
    if (this.has(target)) return this;
    const slot = this.graph.edges.add(target.handle);
    target.incomingReferences++;
    if (this.tail === NO_SLOT) this.head = slot;
    else this.graph.edges.setNext(this.tail, slot);
    this.tail = slot;
    this.count++;
    this.mutation++;
    return this;
  }

  has(node: GraphNode<TId, TData>): boolean {
    if (!(node instanceof CompactGraphNode) || !this.graph.isReferenced(node)) return false;
    for (let slot = this.head; slot !== NO_SLOT; slot = this.graph.edges.next(slot))
      if (this.graph.edges.target(slot) === node.handle) return true;
    return false;
  }

  delete(node: GraphNode<TId, TData>): boolean {
    if (!(node instanceof CompactGraphNode) || !this.graph.isReferenced(node)) return false;
    const edges = this.graph.edges;
    let previous = NO_SLOT;
    for (let slot = this.head; slot !== NO_SLOT; slot = edges.next(slot)) {
      if (edges.target(slot) === node.handle) {
        const next = edges.next(slot);
        if (previous === NO_SLOT) this.head = next;
        else edges.setNext(previous, next);
        if (this.tail === slot) this.tail = previous;
        edges.remove(slot);
        this.count--;
        this.mutation++;
        node.incomingReferences--;
        this.graph.releaseUnreferencedNode(node);
        return true;
      }
      previous = slot;
    }
    return false;
  }

  clear(): void {
    const edges = this.graph.edges;
    let slot = this.head;
    while (slot !== NO_SLOT) {
      const next = edges.next(slot);
      const target = this.graph.nodeAt(edges.target(slot));
      target.incomingReferences--;
      this.graph.releaseUnreferencedNode(target);
      edges.remove(slot);
      slot = next;
    }
    if (this.count) this.mutation++;
    this.count = 0;
    this.head = this.tail = NO_SLOT;
  }

  forEach(callback: (value: CompactGraphNode<TId, TData>, value2: CompactGraphNode<TId, TData>, neighbors: this) => void, thisArg?: unknown): void {
    if (typeof callback !== 'function') throw new TypeError('Compact graph neighbor callback must be a function');
    const edges = this.graph.edges;
    let slot = this.head;
    while (slot !== NO_SLOT) {
      const order = edges.order(slot);
      const mutation = this.mutation;
      const node = this.graph.nodeAt(edges.target(slot));
      callback.call(thisArg, node, node, this);
      if (mutation === this.mutation) slot = edges.next(slot);
      else {
        slot = this.head;
        while (slot !== NO_SLOT && edges.order(slot) <= order) slot = edges.next(slot);
      }
    }
  }

  values(): IterableIterator<CompactGraphNode<TId, TData>> { return new CompactNeighborIterator(this); }
  keys(): IterableIterator<CompactGraphNode<TId, TData>> { return this.values(); }
  entries(): IterableIterator<[CompactGraphNode<TId, TData>, CompactGraphNode<TId, TData>]> { return new CompactNeighborEntryIterator(this); }
  [Symbol.iterator](): IterableIterator<CompactGraphNode<TId, TData>> { return this.values(); }

  private requireCurrent(node: GraphNode<TId, TData>): CompactGraphNode<TId, TData> {
    if (!this.graph.isCurrent(this) || !(node instanceof CompactGraphNode) || !this.graph.isCurrent(node))
      throw new Error('Compact graph links require current nodes of the same graph');
    return node;
  }
}

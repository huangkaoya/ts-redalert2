/** The ordered neighbor operations consumed by path finding and terrain scans. */
export interface GraphNeighbors<TNode> extends Iterable<TNode> {
  readonly size: number;
  has(node: TNode): boolean;
  forEach(callback: (node: TNode) => void): void;
}

export interface GraphNode<TId, TData> {
  readonly id: TId;
  data: TData;
  readonly neighbors: GraphNeighbors<GraphNode<TId, TData>>;
  addLink(node: GraphNode<TId, TData>): void;
  removeLink(node: GraphNode<TId, TData>): void;
  deleteLinks(): void;
}

/** Common public graph surface; implementations preserve insertion order. */
export interface GraphLike<TId, TData> {
  addNode(id: TId, data: TData): GraphNode<TId, TData>;
  removeNode(id: TId): boolean;
  hasNode(id: TId): boolean;
  getNode(id: TId): GraphNode<TId, TData> | undefined;
  getNodeCount(): number;
  forEachNode(callback: (node: GraphNode<TId, TData>) => void): void;
  clear(): void;
}

export class Node<TId, TData> {
  readonly id: TId;
  data: TData;
  readonly neighbors = new Set<Node<TId, TData>>();

  constructor(id: TId, data: TData) {
    this.id = id;
    this.data = data;
  }

  addLink(node: Node<TId, TData>): void {
    this.neighbors.add(node);
    if (node !== this) node.neighbors.add(this);
  }

  removeLink(node: Node<TId, TData>): void {
    this.neighbors.delete(node);
    node.neighbors.delete(this);
  }

  deleteLinks(): void {
    for (const node of this.neighbors) node.neighbors.delete(this);
    this.neighbors.clear();
  }
}

export class Graph<TId, TData> {
  private readonly nodes = new Map<TId, Node<TId, TData>>();

  addNode(id: TId, data: TData): Node<TId, TData> {
    let node = this.getNode(id);
    if (node) node.data = data;
    else node = new Node(id, data);
    this.nodes.set(id, node);
    return node;
  }

  removeNode(id: TId): boolean {
    const node = this.getNode(id);
    if (!node) return false;
    node.deleteLinks();
    this.nodes.delete(id);
    return true;
  }

  hasNode(id: TId): boolean {
    return this.nodes.has(id);
  }

  getNode(id: TId): Node<TId, TData> | undefined {
    return this.nodes.get(id);
  }

  getNodeCount(): number {
    return this.nodes.size;
  }

  forEachNode(callback: (node: Node<TId, TData>) => void): void {
    for (const node of this.nodes.values()) callback(node);
  }

  clear(): void {
    for (const node of this.nodes.values()) node.deleteLinks();
    this.nodes.clear();
  }
}

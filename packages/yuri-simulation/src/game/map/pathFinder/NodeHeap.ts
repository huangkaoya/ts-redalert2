import type { HeapSearchState } from './SearchStatePool';

interface NodeHeap<State extends HeapSearchState> {
  data: State[];
  length: number;
  compare(first: State, second: State): number;
  setNodeId(node: State, index: number): void;
  push(node: State): void;
  pop(): State | undefined;
  peek(): State | undefined;
  updateItem(index: number): void;
  up(index: number): void;
  down(index: number): void;
}

interface NodeHeapConstructor {
  new <State extends HeapSearchState>(items?: State[]): NodeHeap<State>;
}

let __export_NodeHeap: NodeHeapConstructor;
var i: NodeHeapConstructor;
__export_NodeHeap = i = class<State extends HeapSearchState> {
  data: State[];
  length: number;

  constructor(items: State[] = []) {
    if (((this.data = items), (this.length = items.length), 0 < this.length))
      for (let index = this.length >> 1; 0 <= index; index--) this.down(index);
    for (let index = 0; index < this.length; ++index) this.setNodeId(this.data[index], index);
  }
  compare(first: State, second: State): number {
    return first.fScore - second.fScore;
  }
  setNodeId(node: State, index: number): void {
    node.heapIndex = index;
  }
  push(node: State): void {
    (this.data.push(node), this.setNodeId(node, this.length), this.length++, this.up(this.length - 1));
  }
  pop(): State | undefined {
    if (0 !== this.length) {
      var node = this.data[0];
      return (
        this.length--,
        0 < this.length && ((this.data[0] = this.data[this.length]), this.setNodeId(this.data[0], 0), this.down(0)),
        this.data.pop(),
        node
      );
    }
  }
  peek(): State | undefined {
    return this.data[0];
  }
  updateItem(index: number): void {
    (this.down(index), this.up(index));
  }
  up(index: number): void {
    let data = this.data;
    for (var node = data[index]; 0 < index; ) {
      var parentIndex = (index - 1) >> 1,
        parent = data[parentIndex];
      if (0 <= this.compare(node, parent)) break;
      ((data[index] = parent), this.setNodeId(parent, index), (index = parentIndex));
    }
    ((data[index] = node), this.setNodeId(node, index));
  }
  down(index: number): void {
    let data = this.data;
    for (var firstLeafIndex = this.length >> 1, node = data[index]; index < firstLeafIndex; ) {
      let childIndex = 1 + (index << 1);
      var rightChildIndex = childIndex + 1;
      let child = data[childIndex];
      if ((rightChildIndex < this.length && this.compare(data[rightChildIndex], child) < 0 && ((childIndex = rightChildIndex), (child = data[rightChildIndex])), 0 <= this.compare(child, node))) break;
      ((data[index] = child), this.setNodeId(child, index), (index = childIndex));
    }
    ((data[index] = node), this.setNodeId(node, index));
  }
};
export { __export_NodeHeap as NodeHeap };

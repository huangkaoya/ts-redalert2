export type FrustumLike<Box> = { intersectsBox(box: Box): boolean };
export type OctreeNode<Box> = {
  children: OctreeNode<Box>[] | null;
  visible: boolean;
  box: Box;
  isOctree?: boolean;
  config: { skipInvisMatrixUpdate: boolean };
  updateMatrixWorld(force: boolean): void;
};

let __export_FrustumCuller: typeof i;
class i {
  cull<Box>(root: OctreeNode<Box>, frustum: FrustumLike<Box>): OctreeNode<Box>[] {
    const visibleNodes: OctreeNode<Box>[] = [];
    (function visit(node: OctreeNode<Box>, activeFrustum: FrustumLike<Box>, result: OctreeNode<Box>[], level = 0): void {
      const children = node.children;
      let index: number;
      const wasVisible = node.visible;
      if (activeFrustum.intersectsBox(node.box)) {
        if (((node.visible = !0), null !== children))
          for (index = 0; index < children.length; ++index)
            children[index].isOctree ? visit(children[index], activeFrustum, result, level + 1) : !wasVisible && node.config.skipInvisMatrixUpdate && children[index].updateMatrixWorld(!1);
        result.push(node);
      } else node.visible = !1;
    })(root, frustum, visibleNodes);
    return visibleNodes;
  }
}
__export_FrustumCuller = i;
export { __export_FrustumCuller as FrustumCuller };

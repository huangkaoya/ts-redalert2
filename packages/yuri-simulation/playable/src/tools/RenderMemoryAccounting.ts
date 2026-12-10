/** Diagnostic only. Logical byte counts are not process footprint or driver allocation. */
type ObjectRecord = Record<string, unknown>;
export interface RenderAccountingRoot {
  label: string;
  value: unknown;
}
export interface RenderAccountingInput {
  scenes: readonly unknown[];
  caches: readonly RenderAccountingRoot[];
  domCanvases?: readonly unknown[];
  mainCanvas?: unknown;
  maxTextureSize?: number | null;
  drawingBuffer?: {
    width: number;
    height: number;
    depthBits: number | null;
    stencilBits: number | null;
    samples: number | null;
  };
  renderLists?: RenderListObservation;
}
interface ArrayRecord {
  bytes: number;
  owners: Set<string>;
}
interface GeometryRecord {
  label: string;
  uuid: string | null;
  owners: Set<string>;
  arrayBytes: number;
  instanceArrayBytes: number;
  gpuBytes: number;
}
interface TextureRecord {
  label: string;
  uuid: string | null;
  owners: Set<string>;
  width: number | null;
  height: number | null;
  format: number | null;
  type: number | null;
  mipLevels: number | null;
  gpuBytes: number | null;
  unknown: string | null;
}
interface RenderItemRecord extends ObjectRecord {
  object?: unknown;
  geometry?: unknown;
  material?: unknown;
}
interface RenderListRecord {
  opaque: RenderItemRecord[];
  transparent: RenderItemRecord[];
  push: (...args: unknown[]) => unknown;
}
interface ObservedList {
  list: WeakRef<RenderListRecord>;
  generation: number;
  items: WeakRef<RenderItemRecord>[];
  seen: WeakSet<RenderItemRecord>;
  originalPush: WeakRef<RenderListRecord["push"]>;
  wrappedPush: WeakRef<RenderListRecord["push"]>;
}
export interface RenderListObservation {
  generation: number;
  lists: Array<{
    generation: number;
    active: RenderItemRecord[];
    pooled: RenderItemRecord[];
  }>;
  observer: {
    liveLists: number;
    liveItemWeakRefs: number;
    deadListWeakRefsPruned: number;
    deadItemWeakRefsPruned: number;
    weakRefStorageBytes: null;
  };
}
function object(value: unknown): ObjectRecord | undefined {
  return value !== null && typeof value === "object"
    ? (value as ObjectRecord)
    : undefined;
}
function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function dimensions(
  value: unknown,
): { width: number; height: number } | undefined {
  const source = object(value),
    width = finite(source?.width),
    height = finite(source?.height);
  return width !== null && height !== null && width >= 0 && height >= 0
    ? { width, height }
    : undefined;
}
function isCanvas(value: ObjectRecord): boolean {
  return (
    value.nodeName === "CANVAS" ||
    (typeof HTMLCanvasElement !== "undefined" &&
      value instanceof HTMLCanvasElement) ||
    (typeof OffscreenCanvas !== "undefined" && value instanceof OffscreenCanvas)
  );
}
function isPowerOfTwo(value: number): boolean {
  return value > 0 && Number.isInteger(value) && (value & (value - 1)) === 0;
}
function storedField(value: ObjectRecord, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && "value" in descriptor ? descriptor.value : undefined;
}

function wrapListPush(
  originalPush: RenderListRecord["push"],
  entry: ObservedList,
): RenderListRecord["push"] {
  // This closure must not capture the list. Bookkeeping also must not retain
  // originalPush strongly: r94 push closes over its complete render-item pool.
  return function (this: unknown, ...pushArgs: unknown[]): unknown {
    const returned = originalPush.apply(this, pushArgs);
    const list = this as RenderListRecord;
    const material = object(pushArgs[2]),
      items = material?.transparent === true ? list.transparent : list.opaque;
    const item = items[items.length - 1];
    if (item && !entry.seen.has(item)) {
      entry.seen.add(item);
      entry.items.push(new WeakRef(item));
    }
    return returned;
  };
}

/** Observe the actual r94 calls. Never calls get(), retains only WeakRefs, and restores wrappers. */
export function observeRenderLists(
  value: unknown,
): { sample(): RenderListObservation; dispose(): void } | undefined {
  const renderer = object(value),
    lists = object(renderer?.renderLists);
  if (
    !lists ||
    typeof lists.get !== "function" ||
    typeof lists.dispose !== "function"
  )
    return undefined;
  const get = lists.get as (...args: unknown[]) => unknown,
    dispose = lists.dispose as (...args: unknown[]) => unknown;
  let generation = 0,
    deadLists = 0,
    deadItems = 0,
    calls = 0;
  let observed: ObservedList[] = [];
  const known = new WeakMap<RenderListRecord, ObservedList>();
  const prune = (): void => {
    observed = observed.filter((entry) => {
      if (!entry.list.deref()) {
        deadLists++;
        return false;
      }
      entry.items = entry.items.filter((item) => {
        if (item.deref()) return true;
        deadItems++;
        return false;
      });
      return true;
    });
  };
  const wrappedGet = function (this: unknown, ...args: unknown[]): unknown {
    const result = get.apply(this, args),
      candidate = object(result);
    if (
      candidate &&
      Array.isArray(candidate.opaque) &&
      Array.isArray(candidate.transparent) &&
      typeof candidate.push === "function"
    ) {
      const list = candidate as unknown as RenderListRecord;
      if (!known.has(list)) {
        const originalPush = list.push;
        const entry: ObservedList = {
          list: new WeakRef(list),
          generation,
          items: [],
          seen: new WeakSet(),
          originalPush: new WeakRef(originalPush),
          wrappedPush: new WeakRef(originalPush),
        };
        const wrappedPush = wrapListPush(originalPush, entry);
        entry.wrappedPush = new WeakRef(wrappedPush);
        // A newly observed list may already have a frame; do not reset or rebuild it.
        for (const item of [...list.opaque, ...list.transparent])
          if (!entry.seen.has(item)) {
            entry.seen.add(item);
            entry.items.push(new WeakRef(item));
          }
        list.push = wrappedPush;
        known.set(list, entry);
        observed.push(entry);
      }
    }
    if (++calls % 120 === 0) prune();
    return result;
  };
  const wrappedDispose = function (this: unknown, ...args: unknown[]): unknown {
    const returned = dispose.apply(this, args);
    generation++;
    prune();
    return returned;
  };
  lists.get = wrappedGet;
  lists.dispose = wrappedDispose;
  return {
    sample() {
      prune();
      const snapshots: RenderListObservation["lists"] = [];
      for (const entry of observed) {
        const list = entry.list.deref();
        if (!list) continue;
        const active = [...list.opaque, ...list.transparent],
          activeSet = new Set(active);
        const pooled: RenderItemRecord[] = [];
        for (const ref of entry.items) {
          const item = ref.deref();
          if (item && !activeSet.has(item)) pooled.push(item);
        }
        snapshots.push({ generation: entry.generation, active, pooled });
      }
      return {
        generation,
        lists: snapshots,
        observer: {
          liveLists: observed.length,
          liveItemWeakRefs: observed.reduce(
            (sum, entry) => sum + entry.items.length,
            0,
          ),
          deadListWeakRefsPruned: deadLists,
          deadItemWeakRefsPruned: deadItems,
          weakRefStorageBytes: null,
        },
      };
    },
    dispose() {
      if (lists.get === wrappedGet) lists.get = get;
      if (lists.dispose === wrappedDispose) lists.dispose = dispose;
      for (const entry of observed) {
        const list = entry.list.deref(),
          wrapped = entry.wrappedPush.deref(),
          original = entry.originalPush.deref();
        if (list && original && list.push === wrapped) list.push = original;
      }
      observed = [];
    },
  };
}

/** Format math follows installed Three r94 constants. Unknown formats are not assumed RGBA8. */
function textureBytesPerTexel(
  format: number | null,
  type: number | null,
): number | null {
  if (type === 1017 || type === 1018) return format === 1023 ? 2 : null;
  if (type === 1019) return format === 1022 ? 2 : null;
  if (type === 1020) return format === 1027 ? 4 : null;
  const channels =
    format === 1021 || format === 1024 || format === 1026
      ? 1
      : format === 1025
        ? 2
        : format === 1022
          ? 3
          : format === 1023
            ? 4
            : null;
  const component =
    type === 1009 || type === 1010
      ? 1
      : type === 1011 || type === 1012 || type === 1016
        ? 2
        : type === 1013 || type === 1014 || type === 1015
          ? 4
          : null;
  return channels === null || component === null ? null : channels * component;
}

export function sampleRenderMemoryAccounting(input: RenderAccountingInput) {
  const views = new Map<ArrayBufferView, ArrayRecord>(),
    buffers = new Map<ArrayBufferLike, ArrayRecord>();
  const geometries = new Map<ObjectRecord, GeometryRecord>(),
    textures = new Map<ObjectRecord, TextureRecord>();
  const gpuAttributes = new Map<
    ObjectRecord,
    { bytes: number; owners: Set<string> }
  >();
  const canvases = new Map<
    ObjectRecord,
    { width: number; height: number; owners: Set<string> }
  >();
  const imageSources = new Set<ObjectRecord>(),
    renderTargets = new Set<ObjectRecord>();
  const seenScene = new Set<ObjectRecord>(),
    sceneObjects = new Set<ObjectRecord>();
  const visitedRoots = new Map<ObjectRecord, Set<string>>(),
    seenMaterials = new Map<ObjectRecord, Set<string>>();
  let viewReferences = 0,
    viewReferenceBytes = 0,
    legacyGeometryObjects = 0,
    unknownImages = 0;
  const unknowns = new Set<string>();
  const addArray = (value: unknown, owner: string): number => {
    if (!ArrayBuffer.isView(value)) return 0;
    viewReferences++;
    viewReferenceBytes += value.byteLength;
    const record = views.get(value);
    if (record) record.owners.add(owner);
    else
      views.set(value, { bytes: value.byteLength, owners: new Set([owner]) });
    const buffer = buffers.get(value.buffer);
    if (buffer) buffer.owners.add(owner);
    else
      buffers.set(value.buffer, {
        bytes: value.buffer.byteLength,
        owners: new Set([owner]),
      });
    return value.byteLength;
  };
  const addCanvas = (value: ObjectRecord, owner: string): void => {
    if (value === input.mainCanvas) return;
    const size = dimensions(value);
    if (!size) {
      unknowns.add("Canvas dimensions unavailable");
      return;
    }
    const entry = canvases.get(value);
    if (entry) entry.owners.add(owner);
    else canvases.set(value, { ...size, owners: new Set([owner]) });
  };
  const addImage = (value: unknown, owner: string): void => {
    if (Array.isArray(value)) {
      for (const item of value) addImage(item, owner);
      return;
    }
    const image = object(value);
    if (!image) return;
    if (isCanvas(image)) addCanvas(image, owner);
    else if (
      !imageSources.has(image) &&
      !ArrayBuffer.isView(storedField(image, "data")) &&
      (image.nodeName === "IMG" ||
        image.nodeName === "VIDEO" ||
        (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap))
    ) {
      imageSources.add(image);
      unknownImages++;
    }
    if (Object.getOwnPropertyDescriptor(image, "data")?.get)
      unknowns.add(
        "Texture image.data accessor not evaluated (r94 atlas can regenerate pixels); retained closure source requires heap snapshot",
      );
    addArray(storedField(image, "data"), `${owner}:textureSource`);
  };
  const addTexture = (
    value: unknown,
    owner: string,
    label: string,
    targetSize?: { width: number; height: number },
  ): void => {
    const texture = object(value);
    if (!texture) return;
    const previous = textures.get(texture);
    if (previous) {
      previous.owners.add(owner);
      addImage(texture.image, owner);
      return;
    }
    const size = targetSize ?? dimensions(texture.image);
    const format = finite(texture.format),
      type = finite(texture.type),
      bpp = textureBytesPerTexel(format, type);
    const record: TextureRecord = {
      label,
      uuid: typeof texture.uuid === "string" ? texture.uuid : null,
      owners: new Set([owner]),
      width: size?.width ?? null,
      height: size?.height ?? null,
      format,
      type,
      mipLevels: null,
      gpuBytes: null,
      unknown: null,
    };
    textures.set(texture, record);
    addImage(texture.image, owner);
    const mipmaps = Array.isArray(texture.mipmaps) ? texture.mipmaps : [];
    for (const mip of mipmaps) addImage(mip, owner);
    if (!size)
      record.unknown =
        "Texture dimensions unavailable (cube/video/opaque source)";
    else if (bpp === null)
      record.unknown = `Unsupported format/type ${format}/${type}`;
    else if (texture.isCompressedTexture === true)
      record.unknown = "Compressed format storage not implemented";
    else if (Array.isArray(texture.image))
      record.unknown = "Cube texture estimate not implemented";
    else {
      let { width, height } = size;
      const image = object(texture.image);
      if (
        !targetSize &&
        input.maxTextureSize &&
        (width > input.maxTextureSize || height > input.maxTextureSize)
      ) {
        if (image && (isCanvas(image) || image.nodeName === "IMG")) {
          const scale = input.maxTextureSize / Math.max(width, height);
          width = Math.floor(width * scale);
          height = Math.floor(height * scale);
        } else record.unknown = "Data/opaque source exceeds MAX_TEXTURE_SIZE";
      }
      const powerNeeded =
        texture.wrapS !== 1001 ||
        texture.wrapT !== 1001 ||
        (texture.minFilter !== 1003 && texture.minFilter !== 1006);
      if (
        !targetSize &&
        image &&
        !ArrayBuffer.isView(storedField(image, "data")) &&
        powerNeeded &&
        (!isPowerOfTwo(width) || !isPowerOfTwo(height))
      ) {
        // r94 makePowerOfTwo resizes canvas/HTML image sources before texImage2D.
        if (isCanvas(image) || image.nodeName === "IMG") {
          width = 2 ** Math.floor(Math.log2(width));
          height = 2 ** Math.floor(Math.log2(height));
        } else
          record.unknown =
            "Non-power-of-two source upload dimensions not observable";
      }
      let bytes = 0,
        levels = 0;
      if (
        mipmaps.length &&
        texture.isDataTexture === true &&
        isPowerOfTwo(width) &&
        isPowerOfTwo(height)
      ) {
        for (const mip of mipmaps) {
          const mipSize = dimensions(mip);
          if (!mipSize) {
            record.unknown = "Manual mip dimensions unavailable";
            break;
          }
          bytes += mipSize.width * mipSize.height * bpp;
          levels++;
        }
      } else {
        bytes = width * height * bpp;
        levels = 1;
        if (
          texture.generateMipmaps === true &&
          isPowerOfTwo(width) &&
          isPowerOfTwo(height) &&
          texture.minFilter !== 1003 &&
          texture.minFilter !== 1006
        ) {
          while (width > 1 || height > 1) {
            width = Math.max(1, Math.floor(width / 2));
            height = Math.max(1, Math.floor(height / 2));
            bytes += width * height * bpp;
            levels++;
          }
        }
      }
      if (!record.unknown) {
        record.gpuBytes = bytes;
        record.mipLevels = levels;
      }
    }
    if (record.unknown) unknowns.add(record.unknown);
  };
  const addGeometry = (value: unknown, owner: string, label: string): void => {
    const geometry = object(value);
    if (!geometry) return;
    const record = geometries.get(geometry);
    if (record?.owners.has(owner)) return;
    const current = record ?? {
      label,
      uuid: typeof geometry.uuid === "string" ? geometry.uuid : null,
      owners: new Set<string>(),
      arrayBytes: 0,
      instanceArrayBytes: 0,
      gpuBytes: 0,
    };
    current.owners.add(owner);
    geometries.set(geometry, current);
    const attributes = object(geometry.attributes);
    if (!attributes && geometry.isGeometry === true) {
      if (!record) legacyGeometryObjects++;
      unknowns.add(
        "Legacy THREE.Geometry object arrays require heap snapshot; not byte-estimated",
      );
    }
    const all = [
      ...Object.entries(attributes ?? {}),
      ["index", geometry.index] as [string, unknown],
    ];
    const geometryGpuAttributes = new Set<ObjectRecord>();
    const morphAttributes = object(geometry.morphAttributes);
    for (const [name, entries] of Object.entries(morphAttributes ?? {}))
      if (Array.isArray(entries))
        for (let index = 0; index < entries.length; index++)
          all.push([`morph.${name}.${index}`, entries[index]]);
    for (const [name, value] of all) {
      const attribute = object(value);
      if (!attribute) continue;
      const data =
        attribute.isInterleavedBufferAttribute === true
          ? object(attribute.data)
          : attribute;
      const array = data?.array;
      const instance =
        attribute.isInstancedBufferAttribute === true ||
        data?.isInstancedInterleavedBuffer === true ||
        name.startsWith("instance");
      const attributeOwner = `${owner}:${instance ? "instanceAttributes" : "geometryAttributes"}`;
      const bytes = addArray(array, attributeOwner);
      if (!record) {
        current.arrayBytes += bytes;
        if (instance) current.instanceArrayBytes += bytes;
        if (data && !geometryGpuAttributes.has(data)) {
          current.gpuBytes += bytes;
          geometryGpuAttributes.add(data);
        }
      }
      if (data && ArrayBuffer.isView(array)) {
        const gpu = gpuAttributes.get(data);
        if (gpu) gpu.owners.add(attributeOwner);
        else
          gpuAttributes.set(data, {
            bytes: array.byteLength,
            owners: new Set([attributeOwner]),
          });
      }
    }
  };
  const addMaterial = (value: unknown, owner: string): void => {
    if (Array.isArray(value)) {
      for (const material of value) addMaterial(material, owner);
      return;
    }
    const material = object(value);
    if (!material) return;
    const owners = seenMaterials.get(material) ?? new Set<string>();
    if (owners.has(owner)) return;
    owners.add(owner);
    seenMaterials.set(material, owners);
    for (const [key, entry] of Object.entries(material)) {
      const candidate = object(entry);
      if (candidate?.isTexture === true)
        addTexture(candidate, owner, `material.${key}`);
    }
    const uniforms = object(material.uniforms);
    for (const [key, entry] of Object.entries(uniforms ?? {})) {
      const value = object(entry)?.value;
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        if (object(item)?.isTexture === true)
          addTexture(item, owner, `uniform.${key}`);
        else addArray(item, `${owner}:uniformArrays`);
      }
    }
  };
  const targetRecords: Array<{
    label: string;
    width: number;
    height: number;
    depthStencilLogicalBytes: number | null;
    depthStencilFormat: string | null;
  }> = [];
  const addTarget = (value: unknown, label: string): void => {
    const target = object(value);
    if (!target || renderTargets.has(target)) return;
    renderTargets.add(target);
    const size = dimensions(target);
    if (!size) {
      unknowns.add("RenderTarget dimensions unavailable");
      return;
    }
    const faces = target.isWebGLRenderTargetCube === true ? 6 : 1;
    if (faces === 6)
      unknowns.add("Cube RenderTarget color storage not implemented");
    addTexture(target.texture, "renderTargets", `${label}.color`, size);
    if (faces === 6) {
      const texture = object(target.texture);
      const entry = texture ? textures.get(texture) : undefined;
      if (entry) {
        entry.gpuBytes = null;
        entry.mipLevels = null;
        entry.unknown = "Cube RenderTarget color storage not implemented";
      }
    }
    let depthStencilLogicalBytes: number | null = 0,
      depthStencilFormat: string | null = null;
    if (target.depthTexture)
      addTexture(target.depthTexture, "renderTargets", `${label}.depth`, size);
    else if (target.depthBuffer === true) {
      depthStencilFormat =
        target.stencilBuffer === true
          ? "DEPTH_STENCIL nominal 24+8 bits"
          : "DEPTH_COMPONENT16";
      depthStencilLogicalBytes =
        size.width *
        size.height *
        (target.stencilBuffer === true ? 4 : 2) *
        faces;
    }
    targetRecords.push({
      label,
      ...size,
      depthStencilLogicalBytes,
      depthStencilFormat,
    });
  };
  const addSceneObject = (value: unknown, owner = "scene"): void => {
    const node = object(value);
    if (!node || seenScene.has(node)) return;
    seenScene.add(node);
    sceneObjects.add(node);
    const category =
      node.isBatchedMesh === true
        ? `${owner}:sourceBatchedMesh`
        : object(node.geometry)?.isInstancedBufferGeometry === true
          ? `${owner}:instancedBatchCopy`
          : owner;
    const label =
      typeof node.name === "string" && node.name
        ? node.name
        : typeof node.type === "string"
          ? node.type
          : "Object3D";
    if (node.geometry) addGeometry(node.geometry, category, label);
    if (node.material) addMaterial(node.material, category);
    if (node.customDepthMaterial)
      addMaterial(node.customDepthMaterial, `${category}:depthMaterial`);
    if (node.customDistanceMaterial)
      addMaterial(node.customDistanceMaterial, `${category}:distanceMaterial`);
    const shadow = object(node.shadow);
    if (shadow) {
      addTarget(shadow.map, `${label}.shadow`);
      addTarget(shadow.mapPass, `${label}.shadowPass`);
    }
    if (node.isScene === true) {
      addTexture(
        object(node.background)?.isTexture === true
          ? node.background
          : undefined,
        owner,
        "scene.background",
      );
      addTexture(
        object(node.environment)?.isTexture === true
          ? node.environment
          : undefined,
        owner,
        "scene.environment",
      );
    }
    if (Array.isArray(node.children))
      for (const child of node.children) addSceneObject(child, owner);
  };
  const visitCache = (value: unknown, owner: string): void => {
    if (ArrayBuffer.isView(value)) {
      addArray(value, owner);
      return;
    }
    const entry = object(value);
    if (!entry) return;
    const owners = visitedRoots.get(entry) ?? new Set<string>();
    if (owners.has(owner)) return;
    owners.add(owner);
    visitedRoots.set(entry, owners);
    if (entry.isTexture === true) {
      addTexture(entry, owner, owner);
      return;
    }
    if (entry.isWebGLRenderTarget === true) {
      addTarget(entry, owner);
      return;
    }
    if (entry.attributes || entry.isGeometry === true) {
      addGeometry(entry, owner, owner);
      return;
    }
    if (isCanvas(entry)) {
      addCanvas(entry, owner);
      return;
    }
    if (value instanceof Map) {
      for (const [key, child] of value) {
        visitCache(key, owner);
        visitCache(child, owner);
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const child of value) visitCache(child, owner);
      return;
    }
    for (const key of [
      "atlas",
      "texture",
      "image",
      "images",
      "data",
      "imageData",
      "imageRects",
      "geometries",
    ]) {
      if (Object.getOwnPropertyDescriptor(entry, key)?.get)
        unknowns.add(`Cache accessor ${key} not evaluated`);
      visitCache(storedField(entry, key), owner);
    }
  };
  for (const scene of input.scenes) addSceneObject(scene);
  for (const cache of input.caches)
    visitCache(cache.value, `cache:${cache.label}`);
  for (const canvas of input.domCanvases ?? []) {
    const entry = object(canvas);
    if (entry && isCanvas(entry)) addCanvas(entry, "DOMCanvas");
  }
  let activeItems = 0,
    pooledItems = 0,
    retiredItems = 0,
    renderListOnlyObjects = 0;
  const observedItems = new Set<RenderItemRecord>(),
    renderOnlyNodes = new Set<ObjectRecord>();
  for (const list of input.renderLists?.lists ?? [])
    for (const [kind, items] of [
      ["active", list.active],
      ["pooledTail", list.pooled],
    ] as const)
      for (const item of items) {
        if (observedItems.has(item)) continue;
        observedItems.add(item);
        const retired = list.generation !== input.renderLists!.generation;
        if (retired) retiredItems++;
        else if (kind === "active") activeItems++;
        else pooledItems++;
        const owner = `renderList:${retired ? "retiredGeneration" : kind}`;
        addGeometry(item.geometry, owner, owner);
        addMaterial(item.material, owner);
        const node = object(item.object);
        if (node && !sceneObjects.has(node)) renderOnlyNodes.add(node);
        // Do not recursively walk item.object.parent: it would include unrelated game graphs.
        if (node?.geometry) addGeometry(node.geometry, owner, owner);
        if (node?.material) addMaterial(node.material, owner);
      }
  renderListOnlyObjects = renderOnlyNodes.size;
  const summarizeArrays = (records: Iterable<ArrayRecord>) => {
    const partition = new Map<
      string,
      { ownerSet: string[]; count: number; bytes: number }
    >();
    let bytes = 0,
      count = 0;
    for (const record of records) {
      bytes += record.bytes;
      count++;
      const owners = [...record.owners].sort(),
        key = owners.join("|");
      const bucket = partition.get(key) ?? {
        ownerSet: owners,
        count: 0,
        bytes: 0,
      };
      bucket.count++;
      bucket.bytes += record.bytes;
      partition.set(key, bucket);
    }
    return {
      count,
      bytes,
      partition: [...partition.values()].sort((a, b) => b.bytes - a.bytes),
    };
  };
  const textureDetails = [...textures.values()]
    .map((entry) => ({ ...entry, owners: [...entry.owners].sort() }))
    .sort((a, b) => (b.gpuBytes ?? 0) - (a.gpuBytes ?? 0));
  const geometryDetails = [...geometries.values()]
    .map((entry) => ({ ...entry, owners: [...entry.owners].sort() }))
    .sort((a, b) => b.arrayBytes - a.arrayBytes);
  const drawing = input.drawingBuffer;
  return {
    version: 1,
    coverage: {
      sceneRoots: input.scenes.length,
      sceneObjects: sceneObjects.size,
      cacheRoots: input.caches.map((root) => root.label),
      maximumTextureSize: input.maxTextureSize ?? null,
    },
    scope:
      "Reachable scene/cache arrays and observed r94 render lists only; not a heap traversal or process-footprint measurement",
    cpu: {
      typedArrays: {
        ownerReferences: viewReferences,
        ownerReferenceBytes: viewReferenceBytes,
        uniqueViews: summarizeArrays(views.values()),
        uniqueBackingBuffers: summarizeArrays(buffers.values()),
      },
      canvases: {
        count: canvases.size,
        rgba32NominalBytes: [...canvases.values()].reduce(
          (sum, entry) => sum + entry.width * entry.height * 4,
          0,
        ),
        boundary:
          "Nominal one RGBA32 backing per unique non-WebGL canvas; actual native backing, alignment and copies unknown",
        details: [...canvases.values()]
          .map((entry) => ({ ...entry, owners: [...entry.owners].sort() }))
          .sort((a, b) => b.width * b.height - a.width * a.height),
      },
      opaqueDecodedImageSources: { count: unknownImages, bytes: null },
      legacyGeometryObjects,
    },
    gpu: {
      boundary:
        "Potential logical upload storage, deduplicated by BufferAttribute/interleaved data identity and Texture identity; not measured residency, driver overhead, or additive with iOS physFootprint",
      attributeBuffers: summarizeArrays(gpuAttributes.values()),
      textures: {
        count: textures.size,
        knownLogicalBytes: textureDetails.reduce(
          (sum, entry) => sum + (entry.gpuBytes ?? 0),
          0,
        ),
        unknownCount: textureDetails.filter((entry) => entry.gpuBytes === null)
          .length,
        details: textureDetails,
      },
      renderTargets: {
        count: renderTargets.size,
        depthStencilLogicalBytes: targetRecords.reduce(
          (sum, entry) => sum + (entry.depthStencilLogicalBytes ?? 0),
          0,
        ),
        details: targetRecords,
      },
      drawingBuffer: drawing
        ? {
            ...drawing,
            oneRGBA8ColorSurfaceNominalBytes:
              drawing.width * drawing.height * 4,
            oneDepthStencilSurfaceNominalBytes:
              drawing.depthBits === null || drawing.stencilBits === null
                ? null
                : (drawing.width *
                    drawing.height *
                    (drawing.depthBits + drawing.stencilBits)) /
                  8,
            allocationBytes: null,
            boundary:
              "Color format, native buffering count, MSAA resolve surfaces and driver padding are not introspectable here; nominal surfaces are not a total allocation",
          }
        : null,
    },
    geometries: {
      count: geometries.size,
      largest: geometryDetails.slice(0, 30),
      detailLimit: 30,
    },
    renderLists: {
      observed: !!input.renderLists,
      activeItems,
      pooledTailItems: pooledItems,
      retiredGenerationItems: retiredItems,
      uniqueObservedItems: observedItems.size,
      objectsAbsentFromCurrentScenes: renderListOnlyObjects,
      observer: input.renderLists?.observer ?? null,
      boundary:
        "Only lists and pushes seen after probe installation; older unobserved tail entries and GC timing require heap snapshot; observer bookkeeping bytes unknown",
    },
    unknowns: [...unknowns].sort(),
    additionRules: [
      "CPU uniqueBackingBuffers is a de-duplicated allocation-capacity sum; uniqueViews may overlap within one buffer",
      "Owner-set partitions are disjoint within one metric; geometry/detail and resource-budget totals overlap and must not be added",
      "GPU logical estimates and native canvas estimates must not be added to process footprint or JS heap; unified-memory accounting can overlap",
    ],
  };
}

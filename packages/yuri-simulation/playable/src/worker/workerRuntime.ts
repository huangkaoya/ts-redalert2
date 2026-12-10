import './threeRuntime';
import { VxlFile } from "../data/VxlFile";
import { VxlGeometryMonotoneBuilder } from "../engine/renderable/builder/vxlGeometry/VxlGeometryMonotoneBuilder";
import { BufferGeometrySerializer } from "../engine/gfx/geometry/BufferGeometrySerializer";
import { Section } from '../data/vxl/Section';
import { planCompactVxlGeometry, buildCompactVxlGeometry } from '../engine/renderable/builder/vxlGeometry/CompactVxlGeometry';
import { WaveFile } from "@ra2web/wavefile";
import { expose, Transfer } from "threads/worker";
import type { WorkerBinaryInput, WorkerRuntimeApi } from "./WorkerApi";
import { asWorkerFacade } from "./WorkerBridge";
import {
  WORKER_INCIDENT_MESSAGE_TYPE,
  describeWorkerFailure,
  type WorkerFailureDescription,
  type WorkerIncidentKind,
} from "./WorkerIncidentMessage";

type WorkerErrorEventLike = {
  colno?: number;
  error?: unknown;
  filename?: string;
  lineno?: number;
  message?: string;
};

type WorkerRejectionEventLike = {
  reason?: unknown;
};

/** The DOM lib types `self` as a Window, so the worker scope is narrowed manually. */
type WorkerGlobalScopeLike = {
  addEventListener(
    type: "error",
    listener: (event: WorkerErrorEventLike) => void,
  ): void;
  addEventListener(
    type: "unhandledrejection",
    listener: (event: WorkerRejectionEventLike) => void,
  ): void;
  postMessage(message: unknown): void;
};

const workerScope = self as unknown as WorkerGlobalScopeLike;

function reportIncidentToHost(
  kind: WorkerIncidentKind,
  failure: WorkerFailureDescription,
  location: { colno?: number; filename?: string; lineno?: number } = {},
): void {
  try {
    workerScope.postMessage({
      type: WORKER_INCIDENT_MESSAGE_TYPE,
      kind,
      ...failure,
      ...location,
    });
  } catch {
    // A worker that cannot post back is already beyond recovery.
  }
}

workerScope.addEventListener("error", (event) => {
  reportIncidentToHost("error", describeWorkerFailure(event.error ?? event.message), {
    ...(event.filename ? { filename: event.filename } : {}),
    ...(typeof event.lineno === "number" ? { lineno: event.lineno } : {}),
    ...(typeof event.colno === "number" ? { colno: event.colno } : {}),
  });
});

workerScope.addEventListener("unhandledrejection", (event) => {
  reportIncidentToHost(
    "unhandledrejection",
    describeWorkerFailure(event.reason),
  );
});

type VxlFileLike = {
  fromPlain(value: Parameters<WorkerRuntimeApi["generateVxlGeometry"]>[0]): VxlFileLike;
  sections: unknown[];
};

type VxlGeometryBuilder = {
  build(section: unknown, lowQuality: boolean): unknown;
};

type BufferGeometrySerializerLike = {
  serialize(geometry: unknown): ArrayBuffer;
};

function bytesFromBase64(input: string): Uint8Array {
  const decoded = atob(input);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index++) {
    bytes[index] = decoded.charCodeAt(index);
  }
  return bytes;
}

function normalizeBytes(input: WorkerBinaryInput): Uint8Array {
  if (typeof input === "string") {
    return bytesFromBase64(input);
  }
  if (input instanceof Uint8Array) {
    return input;
  }
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new Error("Unsupported WAV input type");
}

function toOwnedUint8Array(decoded: ArrayBuffer | Uint8Array): Uint8Array {
  if (decoded instanceof ArrayBuffer) {
    return new Uint8Array(decoded);
  }
  return decoded.byteOffset === 0 &&
    decoded.byteLength === decoded.buffer.byteLength &&
    decoded.buffer instanceof ArrayBuffer
    ? decoded
    : decoded.slice();
}

function transferDecodedWav(decoded: ArrayBuffer | Uint8Array): Uint8Array {
  const bytes = toOwnedUint8Array(decoded);
  return asWorkerFacade<Uint8Array>(
    Transfer(bytes, [bytes.buffer as ArrayBuffer]),
  );
}

const workerApi: WorkerRuntimeApi = {
  async getBuildInfo() {
    return { assetVersion: typeof __RA2WEB_ASSET_VERSION__ === "string" ? __RA2WEB_ASSET_VERSION__ : "dev", protocol: 1 };
  },
  async decodeWav(input) {
    const wav = new WaveFile(asWorkerFacade<ArrayBuffer>(normalizeBytes(input)));
    if (wav.bitDepth === "4") {
      wav.fromIMAADPCM();
    }
    return transferDecodedWav(wav.toBuffer() as ArrayBuffer | Uint8Array);
  },

  async generateVxlGeometry(vxlFile, modelQuality) {
    const vxlModule = asWorkerFacade<{ VxlFile: new () => VxlFileLike }>(
      { VxlFile },
    );
    const geometryBuilderModule = asWorkerFacade<{
      VxlGeometryMonotoneBuilder: new () => VxlGeometryBuilder;
    }>({ VxlGeometryMonotoneBuilder });
    const serializerModule = asWorkerFacade<{
      BufferGeometrySerializer: new () => BufferGeometrySerializerLike;
    }>({ BufferGeometrySerializer });

    const vxl = new vxlModule.VxlFile().fromPlain(vxlFile);
    const lowQuality = modelQuality === 0;
    const serializer = new serializerModule.BufferGeometrySerializer();
    const buffers = vxl.sections.map((section: unknown) =>
      serializer.serialize(
        new geometryBuilderModule.VxlGeometryMonotoneBuilder().build(section, lowQuality),
      ),
    );

    return asWorkerFacade<ArrayBuffer[]>(Transfer(buffers, buffers));
  },
  async planVxlGeometry(section, modelQuality) {
    if (modelQuality !== 0 && modelQuality !== 1) throw new RangeError('Invalid compact VXL model quality');
    return planCompactVxlGeometry(new Section().fromPlain(section), modelQuality === 0);
  },
  async generatePlannedVxlGeometry(section, modelQuality, plan) {
    if (modelQuality !== 0 && modelQuality !== 1) throw new RangeError('Invalid compact VXL model quality');
    const geometry = await buildCompactVxlGeometry(new Section().fromPlain(section), modelQuality === 0, plan);
    try {
      const bytes = new BufferGeometrySerializer().serialize(geometry);
      if (bytes.byteLength !== plan.serializedBytes) throw new Error('Compact VXL serialized allocation differs from plan');
      return asWorkerFacade<ArrayBuffer>(Transfer(bytes, [bytes]));
    } finally {
      geometry.dispose();
      for (const name of Object.keys(geometry.attributes)) geometry.removeAttribute(name);
      geometry.index = null;
    }
  },
};

expose(workerApi);

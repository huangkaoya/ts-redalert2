import { Pool, spawn, Thread } from "threads";
import { compressFile } from "./archive";
import workerRuntimeUrl from "./workerRuntime.ts?worker&url";
import type {
  ClientIncidentDetails,
  ClientIncidentReporter,
} from "../util/ClientIncidentReporter";
import type { WorkerBinaryInput, WorkerRuntimeApi } from "./WorkerApi";
import {
  isWorkerIncidentMessage,
  type WorkerFailureDescription,
} from "./WorkerIncidentMessage";

type WorkerIncidentPhase =
  | "warmup"
  | "pool"
  | "native-error"
  | "native-error-censored"
  | "native-messageerror"
  | "in-worker-error"
  | "in-worker-unhandledrejection"
  | "queue"
  | "task"
  | "task-init"
  | "wait"
  | "dispose";

type WorkerIncidentDetails = ClientIncidentDetails;

type PoolSubscription = {
  unsubscribe(): void;
};

type WorkerPoolEvent =
  | { size: number; type: "initialized" }
  | { taskID: number; type: "taskCanceled" | "taskQueued" }
  | {
      taskID: number;
      type: "taskCompleted" | "taskFailed" | "taskStart";
      workerID: number;
    }
  | { type: "taskQueueDrained" }
  | { remainingQueue: unknown[]; type: "terminated" };

type WorkerPoolEvents = {
  subscribe(observer: {
    error(error: unknown): void;
    next(event: WorkerPoolEvent): void;
  }): PoolSubscription;
};

type QueuedWorkerTask<Return> = {
  then: Promise<Return>["then"];
};

type WorkerPoolLike<WorkerLib> = {
  completed(allowResolvingImmediately?: boolean): Promise<void>;
  events(): WorkerPoolEvents;
  queue<Return>(
    task: (worker: WorkerLib) => Promise<Return>,
  ): QueuedWorkerTask<Return>;
  terminate(force?: boolean): Promise<void>;
};

type PlainWorkerVxlFile = Parameters<
  WorkerRuntimeApi["generateVxlGeometry"]
>[0];

type HostVxlFile = {
  toPlain(): PlainWorkerVxlFile;
};

type WorkerScope = 'shared' | 'vxl-entry';
export type WorkerLifecycleEvent = {
  kind: 'created' | 'terminated';
  workerId: number;
  scope: WorkerScope;
};
type WorkerLifecycleListener = (event: WorkerLifecycleEvent) => void;
type WorkerRuntimeThread = Awaited<ReturnType<typeof spawn<WorkerRuntimeApi>>>;
type WorkerConnection = { worker: Worker; api: WorkerRuntimeThread };

let nextWorkerId = 1;
const liveWorkers = new WeakMap<Worker, { workerId: number; scope: WorkerScope }>();
const workerLifecycleListeners = new Set<WorkerLifecycleListener>();

function reportWorkerTerminated(worker: Worker): void {
  const identity = liveWorkers.get(worker);
  if (!identity) return;
  liveWorkers.delete(worker);
  for (const listener of workerLifecycleListeners) listener({ ...identity, kind: 'terminated' });
}

/** threads also calls this method when disposing individual members of a pool. */
class LifecycleWorker extends Worker {
  override terminate(): void {
    ownedWorkers.delete(this);
    super.terminate();
    reportWorkerTerminated(this);
  }
}

type WorkerTaskSettlement =
  | {
      taskId: number;
      status: "fulfilled";
    }
  | {
      reason: unknown;
      status: "rejected";
      taskId: number;
    };

let workerPool: WorkerPoolLike<WorkerRuntimeApi> | undefined;
let workerPoolGeneration = 0;
const ownedWorkers = new WeakSet<Worker>();
const notifiedBuildMismatches = new WeakSet<Worker>();
let poolSubscription: PoolSubscription | undefined;
let nextTaskId = 1;
const pendingTasks = new Set<Promise<WorkerTaskSettlement>>();

function getIncidentReporter(): ClientIncidentReporter | undefined {
  return window.__ra2webClientIncidentReporter;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : typeof error === "string"
      ? error
      : "worker error";
}

function isWorkerInitTimeout(error: unknown) {
  return /did not receive an init message from worker after|worker init timeout/i.test(
    getErrorMessage(error),
  );
}

function toWorkerError(description: WorkerFailureDescription): Error {
  const error = new Error(description.message);
  error.name = description.name;
  if (description.stack) {
    error.stack = description.stack;
  }
  return error;
}

/** Keeps the release hash out of the error message so a single root cause does not
 * split into a new Sentry issue on every deploy. */
function workerScriptName(workerUrl: string) {
  try {
    return new URL(workerUrl).pathname.split("/").pop() || workerUrl;
  } catch {
    return workerUrl;
  }
}

/** 低基数分类，用作 Sentry 的 tag 与分组键。三类失败此前因栈相同被合并成一组：
 * 壳应用拦截同源请求（fetch-failed）、普通网络故障（同样 fetch-failed 但浏览器正常）、
 * 以及文件可达却起不动（reachable）。具体状态码单独携带，不直接进分组键。 */
type WorkerScriptOutcome = "fetch-failed" | "http-error" | "reachable";

type WorkerScriptProbe = {
  outcome: WorkerScriptOutcome;
  scriptContentType?: string;
  scriptFetchError?: string;
  scriptStatus?: number;
};

/** 用于区分「文件可达却起不动」那一类的真实成因：内存压力还是页面正在卸载。 */
type WorkerFailureEnvironment = {
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  heapLimitBytes?: number;
  heapUsedBytes?: number;
  visibilityState: DocumentVisibilityState;
};

const workerScriptProbes = new Map<string, Promise<WorkerScriptProbe>>();

async function fetchWorkerScriptStatus(
  workerUrl: string,
): Promise<WorkerScriptProbe> {
  try {
    const response = await fetch(workerUrl, { cache: "no-store" });
    return {
      outcome: response.ok ? "reachable" : "http-error",
      scriptContentType: response.headers.get("content-type") ?? undefined,
      scriptStatus: response.status,
    };
  } catch (error) {
    return { outcome: "fetch-failed", scriptFetchError: getErrorMessage(error) };
  }
}

function readWorkerFailureEnvironment(): WorkerFailureEnvironment {
  // performance.memory 与 navigator.deviceMemory 都是非标准扩展，用交叉类型精确收窄，
  // 不支持的浏览器返回 undefined，下游按缺失处理。
  const memory = (
    performance as Performance & {
      memory?: { jsHeapSizeLimit?: number; usedJSHeapSize?: number };
    }
  ).memory;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number })
    .deviceMemory;
  return {
    deviceMemoryGb: deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
    heapLimitBytes: memory?.jsHeapSizeLimit,
    heapUsedBytes: memory?.usedJSHeapSize,
    visibilityState: document.visibilityState,
  };
}

/** One probe per script URL per page: the result is reused so repeated failures
 * report a consistent cause without repeating the request. */
function probeWorkerScript(workerUrl: string) {
  let probe = workerScriptProbes.get(workerUrl);
  if (!probe) {
    probe = fetchWorkerScriptStatus(workerUrl);
    workerScriptProbes.set(workerUrl, probe);
  }
  return probe;
}

function summarizeWorkerScriptProbe(probe: WorkerScriptProbe) {
  switch (probe.outcome) {
    case "reachable":
      // The file is served fine, so the cause is on the worker side rather than the
      // network; kept distinct from the HTTP failures so the two do not merge.
      return `script reachable (HTTP ${probe.scriptStatus})`;
    case "http-error":
      return `script unavailable (HTTP ${probe.scriptStatus})`;
    case "fetch-failed":
      return "script fetch failed";
  }
}

function captureWorkerIncident(
  error: unknown,
  phase: WorkerIncidentPhase,
  details: WorkerIncidentDetails = {},
) {
  const reporter = getIncidentReporter();
  if (!reporter) {
    return;
  }

  const message = getErrorMessage(error);
  const data = { ...details, phase };
  reporter.addBreadcrumb?.("worker_host_error", message, data);

  if (isWorkerInitTimeout(error)) {
    reporter.reportWorkerInitTimeout?.(error, data);
  } else {
    reporter.reportWorkerError?.(error, data);
  }
}

function isWorkerDebugEnabled() {
  const flag = new URLSearchParams(window.location.search).get("workerDebug");
  return flag === "1" || flag === "true";
}

function logWorkerDebug(message: string, details: WorkerIncidentDetails = {}) {
  if (!isWorkerDebugEnabled()) {
    return;
  }

  console.debug("[workerHost]", message, details);
  getIncidentReporter()?.addBreadcrumb?.("worker_host_debug", message, details);
}

function summarizePoolEvent(event: WorkerPoolEvent) {
  switch (event.type) {
    case "initialized":
      return { size: event.size, type: event.type };
    case "taskQueued":
    case "taskCanceled":
      return { taskId: event.taskID, type: event.type };
    case "taskStart":
    case "taskFailed":
      return {
        taskId: event.taskID,
        type: event.type,
        workerId: event.workerID,
      };
    case "taskCompleted":
      return {
        taskId: event.taskID,
        type: event.type,
        workerId: event.workerID,
      };
    case "taskQueueDrained":
      return { type: event.type };
    case "terminated":
      return {
        remainingQueue: event.remainingQueue.length,
        type: event.type,
      };
  }
}

function expectedWorkerBuildVersion() {
  return typeof __RA2WEB_ASSET_VERSION__ === "string"
    ? __RA2WEB_ASSET_VERSION__
    : "dev";
}

function isCurrentWorker(worker: Worker, generation: number) {
  // Isolated VXL tasks own their lifetime independently of the shared pool.
  return ownedWorkers.has(worker) &&
    (liveWorkers.get(worker)?.scope === 'vxl-entry' || generation === workerPoolGeneration);
}

function reportWorkerBuildMismatch(
  worker: Worker,
  generation: number,
  expected: unknown,
  actual: unknown,
  url: string,
) {
  if (
    !isCurrentWorker(worker, generation) ||
    notifiedBuildMismatches.has(worker) ||
    expected !== expectedWorkerBuildVersion() ||
    typeof actual !== "string" ||
    !actual ||
    actual.trim() !== actual ||
    actual === expected
  ) {
    return;
  }
  notifiedBuildMismatches.add(worker);
  window.dispatchEvent(
    new CustomEvent("ra2web:runtime-build-mismatch", {
      detail: { expected, actual, url },
    }),
  );
}

function createWorker(scope: WorkerScope, generation: number) {
  const workerUrl = new URL(workerRuntimeUrl, window.location.href);
  const worker = new LifecycleWorker(workerUrl, { type: "module" });
  const workerUrlText = workerUrl.href;
  const identity = { workerId: nextWorkerId++, scope };
  liveWorkers.set(worker, identity);
  ownedWorkers.add(worker);
  for (const listener of workerLifecycleListeners) listener({ ...identity, kind: 'created' });

  logWorkerDebug("native worker created", { workerUrl: workerUrlText });

  worker.addEventListener("error", (event) => {
    const details: WorkerIncidentDetails = {
      colno: event.colno,
      filename: event.filename,
      lineno: event.lineno,
      workerUrl: workerUrlText,
    };
    const failure = event.error ?? event.message;

    if (failure || event.filename || event.lineno) {
      captureWorkerIncident(failure, "native-error", details);
      return;
    }

    // Every field was withheld by the browser, which happens when the worker script
    // itself never ran. Reachability of the script is the only signal left.
    void reportUnreadableWorkerError(workerUrlText, details);
  });

  worker.addEventListener("messageerror", (event) => {
    captureWorkerIncident("Worker messageerror", "native-messageerror", {
      dataType: typeof event.data,
      workerUrl: workerUrlText,
    });
  });

  worker.addEventListener("message", (event) => {
    const payload: unknown = event.data;
    if (
      payload &&
      typeof payload === "object" &&
      !(payload instanceof Error) &&
      !Array.isArray(payload)
    ) {
      const candidate = payload as Record<string, unknown>;
      if (
        candidate.type === "RA2WEB_RUNTIME_VERSION_MISMATCH" &&
        candidate.url === workerUrlText
      ) {
        reportWorkerBuildMismatch(worker, generation, candidate.expected, candidate.actual, workerUrlText);
      }
    }
    if (!isWorkerIncidentMessage(event.data)) {
      return;
    }
    const { colno, filename, kind, lineno, message, name, stack } = event.data;
    captureWorkerIncident(
      toWorkerError({ message, name, ...(stack ? { stack } : {}) }),
      kind === "error" ? "in-worker-error" : "in-worker-unhandledrejection",
      {
        colno,
        filename,
        lineno,
        workerUrl: workerUrlText,
      },
    );
  });

  return { worker, workerUrl: workerUrlText };
}

async function createVerifiedWorker(scope: WorkerScope, generation = workerPoolGeneration): Promise<WorkerConnection> {
  const { worker, workerUrl } = createWorker(scope, generation);
  let api: WorkerRuntimeThread | undefined;
  try {
    api = await spawn<WorkerRuntimeApi>(worker);
    if (!isCurrentWorker(worker, generation)) {
      throw new Error("Worker pool was disposed during initialization");
    }
    const info = await api.getBuildInfo();
    if (!isCurrentWorker(worker, generation)) {
      throw new Error("Worker pool was disposed during initialization");
    }
    const expected = expectedWorkerBuildVersion();
    if (info.assetVersion !== expected || info.protocol !== 1) {
      reportWorkerBuildMismatch(worker, generation, expected, info.assetVersion, workerUrl);
      throw new Error(`Worker build mismatch: expected ${expected}/1, received ${info.assetVersion}/${info.protocol}`);
    }
    return { worker, api };
  } catch (error) {
    ownedWorkers.delete(worker);
    try {
      if (api) await Thread.terminate(api);
      else worker.terminate();
    } catch (cleanupError) {
      captureWorkerIncident(cleanupError, 'dispose', { scope, initializationError: getErrorMessage(error) });
    }
    throw error;
  }
}

async function reportUnreadableWorkerError(
  workerUrl: string,
  details: WorkerIncidentDetails,
) {
  const probe = await probeWorkerScript(workerUrl);
  const scriptName = workerScriptName(workerUrl);
  captureWorkerIncident(
    new Error(
      `Worker script failed to start (${scriptName}): ${summarizeWorkerScriptProbe(probe)}`,
    ),
    "native-error-censored",
    {
      ...details,
      ...probe,
      ...readWorkerFailureEnvironment(),
      scriptOutcome: probe.outcome,
      unreadableErrorEvent: true,
    },
  );
}

function subscribePoolEvents(pool: WorkerPoolLike<WorkerRuntimeApi>) {
  poolSubscription?.unsubscribe();
  poolSubscription = pool.events().subscribe({
    next(event) {
      logWorkerDebug("pool event", summarizePoolEvent(event));
    },
    error(error) {
      captureWorkerIncident(error, "pool");
      logWorkerDebug("pool error", { message: getErrorMessage(error) });
    },
  });
}

class WorkerTaskProxy {
  constructor(private readonly workerLib: WorkerRuntimeApi) {}

  async decodeWav(input: WorkerBinaryInput) {
    return this.workerLib.decodeWav(input);
  }

  async generateVxlGeometry(vxlFile: HostVxlFile, modelQuality: number) {
    return this.workerLib.generateVxlGeometry(vxlFile.toPlain(), modelQuality);
  }
  async planVxlGeometry(section: Parameters<WorkerRuntimeApi['planVxlGeometry']>[0], modelQuality: number) {
    return this.workerLib.planVxlGeometry(section, modelQuality);
  }
  async generatePlannedVxlGeometry(section: Parameters<WorkerRuntimeApi['generatePlannedVxlGeometry']>[0], modelQuality: number,
    plan: Parameters<WorkerRuntimeApi['generatePlannedVxlGeometry']>[2]) {
    return this.workerLib.generatePlannedVxlGeometry(section, modelQuality, plan);
  }

  async compressFile(input: WorkerBinaryInput, fileName: string) {
    return compressFile(input, fileName);
  }
}

function trackQueuedTask<Return>(
  taskId: number,
  task: QueuedWorkerTask<Return>,
  getTaskStarted: () => boolean,
) {
  const handledTask = new Promise<WorkerTaskSettlement>((resolve) => {
    task.then(
      () => {
        resolve({ status: "fulfilled", taskId });
      },
      (reason) => {
        if (!getTaskStarted()) {
          captureWorkerIncident(reason, "task-init", { taskId });
        }
        resolve({ reason, status: "rejected", taskId });
      },
    );
  });

  pendingTasks.add(handledTask);
}

const workerHostApi = {
  concurrency: Math.max(
    1,
    Math.min(4, (navigator.hardwareConcurrency || 4) - 1),
  ),

  subscribeWorkerLifecycle(listener: WorkerLifecycleListener): () => void {
    workerLifecycleListeners.add(listener);
    return () => { workerLifecycleListeners.delete(listener); };
  },

  /** A task-owned native worker; it never creates or changes the shared pool. */
  async runIsolatedVxlTask(task: (worker: Pick<WorkerTaskProxy, 'generateVxlGeometry' | 'planVxlGeometry' | 'generatePlannedVxlGeometry'>) => Promise<void>, signal?: AbortSignal): Promise<void> {
    let connection: WorkerConnection;
    try {
      connection = await createVerifiedWorker('vxl-entry');
    } catch (error) {
      captureWorkerIncident(error, 'task-init', { scope: 'vxl-entry' });
      throw error;
    }
    let taskFailure: { error: unknown } | undefined;
    try {
      await task(new WorkerTaskProxy(connection.api));
    } catch (error) {
      taskFailure = { error };
      // The owner cancels an obsolete viewport preparation with this signal.
      // An unrelated failure must still be reported even if cancellation raced it.
      if (!(signal?.aborted && error instanceof DOMException && error.name === 'AbortError'))
        captureWorkerIncident(error, 'task', { scope: 'vxl-entry' });
      throw error;
    } finally {
      try {
        await Thread.terminate(connection.api);
      } catch (cleanupError) {
        captureWorkerIncident(cleanupError, 'dispose', {
          scope: 'vxl-entry',
          ...(taskFailure ? { taskError: getErrorMessage(taskFailure.error) } : {}),
        });
        if (!taskFailure) throw cleanupError;
      }
    }
  },

  warmUpPool() {
    try {
      if (!workerPool) {
        logWorkerDebug("warmup start", { concurrency: this.concurrency });
        // Pool invokes the factories immediately, before assigning workerPool.
        const generation = ++workerPoolGeneration;
        workerPool = Pool(
          async () => {
            const { api } = await createVerifiedWorker('shared', generation);
            return api;
          },
          this.concurrency,
        ) as WorkerPoolLike<WorkerRuntimeApi>;
        subscribePoolEvents(workerPool);
      }
      return workerPool;
    } catch (error) {
      ++workerPoolGeneration;
      captureWorkerIncident(error, "warmup");
      throw error;
    }
  },

  queueTask(task: (worker: WorkerTaskProxy) => Promise<unknown>) {
    const pool = this.warmUpPool();
    const taskId = nextTaskId++;
    let taskStarted = false;

    try {
      const queuedTask = pool.queue(async (workerLib) => {
        taskStarted = true;
        try {
          return await task(new WorkerTaskProxy(workerLib));
        } catch (error) {
          captureWorkerIncident(error, "task", { taskId });
          throw error;
        }
      });

      logWorkerDebug("task queued", { taskId });
      trackQueuedTask(taskId, queuedTask, () => taskStarted);
    } catch (error) {
      captureWorkerIncident(error, "queue", { taskId });
      throw error;
    }
  },

  async waitForTasks() {
    const taskBatch = [...pendingTasks];
    for (const task of taskBatch) {
      pendingTasks.delete(task);
    }
    let capturedWaitFailure = false;
    logWorkerDebug("wait start", { pendingTasks: taskBatch.length });

    try {
      if (!taskBatch.length) {
        await workerPool?.completed(true);
        return;
      }

      const settlements = await Promise.all(taskBatch);
      const failedTask = settlements.find(
        (settlement) => settlement.status === "rejected",
      );
      if (failedTask?.status === "rejected") {
        captureWorkerIncident(failedTask.reason, "wait", {
          taskId: failedTask.taskId,
        });
        capturedWaitFailure = true;
        throw failedTask.reason;
      }
    } catch (error) {
      if (!capturedWaitFailure) {
        captureWorkerIncident(error, "wait");
      }
      throw error;
    } finally {
      logWorkerDebug("wait end", { pendingTasks: pendingTasks.size });
    }
  },

  async dispose() {
    const pool = workerPool;
    // Invalidate queued messages and unfinished handshakes before awaiting threads.
    ++workerPoolGeneration;
    if (!pool) {
      return;
    }

    const pendingTaskCount = pendingTasks.size;
    workerPool = undefined;
    pendingTasks.clear();
    poolSubscription?.unsubscribe();
    poolSubscription = undefined;
    logWorkerDebug("dispose", { pendingTasks: pendingTaskCount });

    try {
      await pool.terminate(true);
    } catch (error) {
      captureWorkerIncident(error, "dispose", {
        pendingTasks: pendingTaskCount,
      });
      logWorkerDebug("dispose error", { message: getErrorMessage(error) });
    }
  },
};

export { workerHostApi };

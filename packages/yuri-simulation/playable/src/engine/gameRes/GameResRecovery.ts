import { DownloadError } from '../ResourceLoader';
import { FileNotFoundError } from './importError/FileNotFoundError';
import { FileNotFoundError as VfsFileNotFoundError } from '../../data/vfs/FileNotFoundError';
import { ChecksumError } from './importError/ChecksumError';
import { NoStorageError } from './importError/NoStorageError';
import { StorageQuotaError } from '../../data/vfs/StorageQuotaError';
import { IOError } from '../../data/vfs/IOError';
import { ArchiveDownloadError } from './importError/ArchiveDownloadError';
import { InvalidArchiveError } from './importError/InvalidArchiveError';
import { ArchiveExtractionError } from './importError/ArchiveExtractionError';
import { NoWebAssemblyError } from './importError/NoWebAssemblyError';
import { getResourceLoadContext } from './ResourceLoadContext';
import { getPrimaryStorageFailure } from '../../data/vfs/StorageOperationError';

export type ResourceRecoveryPhase = 'load' | 'import' | 'cleanup' | 'storage';
export type ResourceRecoveryReason = 'cdn' | 'missing' | 'checksum' | 'storage' | 'permission' | 'quota' | 'io' | 'archive' | 'archive-download' | 'wasm';
export interface ResourceRecoveryProblem {
  reason: ResourceRecoveryReason;
  fileName?: string;
  blocksImport: boolean;
}

function causeChain(error: unknown): Error[] {
  const chain: Error[] = [];
  while (error instanceof Error && chain.length < 8 && !chain.includes(error)) {
    chain.push(error);
    error = error.cause;
  }
  return chain;
}

function isDownloadFailure(error: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (error instanceof DownloadError) return true;
  if (error instanceof AggregateError)
    return error.errors.length > 0 && error.errors.every(entry => isDownloadFailure(entry, depth + 1));
  return error instanceof Error && !!error.cause && isDownloadFailure(error.cause, depth + 1);
}

function storageRecoveryReason(error: unknown): ResourceRecoveryReason | undefined {
  const failure = getPrimaryStorageFailure(error);
  if (failure) {
    if (failure.code === 'quota-exceeded') return 'quota';
    if (failure.code === 'permission-denied') return 'permission';
    return 'io';
  }
  const chain = causeChain(error);
  if (chain.some(entry => entry instanceof StorageQuotaError || entry instanceof DOMException && entry.name === 'QuotaExceededError')) return 'quota';
  if (chain.some(entry => entry instanceof NoStorageError)) return 'storage';
  if (chain.some(entry => entry instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(entry.name))) return 'permission';
  if (chain.some(entry => entry instanceof IOError)) return 'io';
}

/** Presentation does not grant permission to clear or replace a resource source. */
export function getStorageFailureMessageKey(error: unknown): 'ts:storage_quota_exceeded' | 'ts:storage_io_error' | 'ts:import_no_storage' | undefined {
  switch (storageRecoveryReason(error)) {
    case 'quota': return 'ts:storage_quota_exceeded';
    case 'storage': return 'ts:import_no_storage';
    case 'permission': case 'io': return 'ts:storage_io_error';
    default: return undefined;
  }
}

// Recover only recognized input/storage failures at their resource boundary.
// A TypeError or a missing site overlay is never evidence of a broken base pack.
export function classifyResourceRecovery(error: unknown, phase: ResourceRecoveryPhase): ResourceRecoveryProblem | undefined {
  const context = getResourceLoadContext(error);
  if (context?.sourceRole === 'main-site') return;
  const problem = (reason: ResourceRecoveryReason, blocksImport = false, fileName?: string): ResourceRecoveryProblem => ({ reason, blocksImport, fileName });
  const storageReason = storageRecoveryReason(error);
  if (storageReason) return problem(storageReason, true);
  if (phase === 'storage' && error instanceof VfsFileNotFoundError) return problem('storage', true);
  if (error instanceof FileNotFoundError) return problem('missing', false, error.file);
  if (error instanceof ChecksumError) return problem('checksum', false, error.file);
  if (context?.family === 'local' && error instanceof VfsFileNotFoundError) return problem('missing', false, context.fileName);
  if (context?.family === 'cdn' && isDownloadFailure(error)) return problem('cdn');
  if (phase === 'import') {
    if (error instanceof ArchiveDownloadError) return problem('archive-download');
    if (error instanceof InvalidArchiveError || error instanceof ArchiveExtractionError) return problem('archive');
    if (error instanceof NoWebAssemblyError) return problem('wasm');
  }
}

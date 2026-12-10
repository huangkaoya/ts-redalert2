interface ReplayUuidRuntime {
  generateUUID(): string;
}

/** Single THREE.Math UUID entry for replay storage / manager. */
const ReplayUuid = THREE.Math as never as ReplayUuidRuntime;

export function generateReplayUuid(): string {
  return ReplayUuid.generateUUID();
}

import { statSync } from 'node:fs';
import { copyFile, cp, mkdir } from 'node:fs/promises';
import path from 'node:path';

export function requireFixtureDirectory(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} to the local fixture directory`);
  const directory = path.resolve(value);
  if (!statSync(directory, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`${name} is not a directory: ${directory}`);
  }
  return directory;
}

export async function copyRuntimeFixtures(work) {
  const source = requireFixtureDirectory('YURI_SIM_RUNTIME_RES');
  const destination = path.join(work, 'res');
  await mkdir(destination, { recursive: true });
  await Promise.all([
    copyFile(path.join(source, 'werhdexp.mix'), path.join(destination, 'werhdexp.mix')),
    cp(path.join(source, 'overlay'), path.join(destination, 'overlay'), { recursive: true }),
  ]);
}

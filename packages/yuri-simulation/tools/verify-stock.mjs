import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    resources: { type: 'string' },
    overlay: { type: 'string' },
    retail: { type: 'string' },
    'report-dir': { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  },
});

if (values.help) {
  console.log(`Usage: node tools/verify-stock.mjs --resources <path> --overlay <path> --retail <path> [--report-dir <path>]

  --resources  Prepared local Yuri resource pack containing map/ and v2/
  --overlay    Local runtime res/ containing werhdexp.mix and overlay/
  --retail     Local original game archives directory

The corresponding environment variables are YURI_SCENARIO_RES, YURI_SIM_RUNTIME_RES,
and WERHD_RETAIL_ROOT. Each test loads local assets and advances a real game instance.`);
  process.exit(0);
}

const fixtures = [
  ['resources', 'YURI_SCENARIO_RES', ['map/xmp03t4.map', 'map/xmp22s8.map', 'v2/manifest.json']],
  ['overlay', 'YURI_SIM_RUNTIME_RES', ['werhdexp.mix', 'overlay']],
  ['retail', 'WERHD_RETAIL_ROOT', ['ra2md.mix', 'expandmd01.mix', 'mapsmd03.mix', 'multimd.mix', 'ra2.mix']],
];
const env = { ...process.env };
for (const [flag, variable, files] of fixtures) {
  const input = values[flag] ?? env[variable];
  if (!input) throw new Error(`Supply --${flag} or ${variable}. See --help.`);
  const root = path.resolve(input);
  for (const file of files) {
    if (!existsSync(path.join(root, file))) throw new Error(`Missing fixture ${path.join(root, file)}`);
  }
  env[variable] = root;
}

const output = values['report-dir'] ? path.resolve(values['report-dir']) : undefined;
const report = (file) => output ? ['--report', path.join(output, file)] : [];
if (output) mkdirSync(output, { recursive: true });

const cases = [
  ['Stock campaign and bridge rules', 'test-yuri-campaign-bridge-damage.mjs'],
  ['Tank bunker and service depot', 'test-dock-eligibility.mjs', report('dock.json')],
  ['Mastermind overload', 'test-mastermind-overload.mjs', report('mastermind.json')],
  ['Repeat capture and skirmish replay', 'test-yuri-repeat-capture-real-game.mjs', ['--skirmish-only'], 'repeat-capture'],
  ['Manual skirmish slots and replay', 'test-yuri-repeat-capture-real-game.mjs', ['--test-mode'], 'manual-slots'],
  ['Stock AI, production and deterministic skirmish', 'test-native-skirmish-game.mjs'],
];

for (const [description, script, args = [], reportDirectory] of cases) {
  console.log(`\n${description}`);
  const testEnv = { ...env };
  if (output && reportDirectory) testEnv.YURI_REPEAT_CAPTURE_OUTPUT = path.join(output, reportDirectory);
  const child = spawnSync(process.execPath, [path.join(import.meta.dirname, script), ...args], {
    cwd: path.dirname(import.meta.dirname), env: testEnv, stdio: 'inherit',
  });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
console.log(`\n${cases.length} stock Yuri validation scenarios passed.`);

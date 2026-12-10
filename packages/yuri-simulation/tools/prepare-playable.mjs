import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';
import { build } from 'vite';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const project = resolve(workspace, '../..');
const host = join(workspace, 'playable');
const artifactRoot = join(project, '.artifacts', 'yuri-playable');
const resourceRoot = resolve(project, process.env.YURI_PLAYABLE_RESOURCES ?? '.artifacts/yuri-assets');
const fromWorkspace = createRequire(join(workspace, 'package.json'));
const { version: appVersion } = JSON.parse(await readFile(join(workspace, 'package.json'), 'utf8'));

async function copyRuntimeAssets(stage) {
    const publicDir = join(stage, 'public');
    const publicJs = join(publicDir, 'js');
    await mkdir(publicJs, { recursive: true });
    const sevenZip = dirname(fromWorkspace.resolve('7z-wasm/package.json'));
    const companions = {
        '7zz.wasm': join(sevenZip, '7zz.wasm'),
        'ffmpeg-core.js': fileURLToPath(import.meta.resolve('@ffmpeg/core')),
        'ffmpeg-core.wasm': fileURLToPath(import.meta.resolve('@ffmpeg/core/wasm')),
    };
    await cp(join(dirname(fromWorkspace.resolve('detect-gpu/package.json')), 'dist', 'benchmarks'),
        join(publicDir, 'gpu-benchmarks'), { recursive: true });
    const assets = {};
    for (const [fileName, source] of Object.entries(companions)) {
        const bytes = await readFile(source);
        assets[fileName] = { fileName, ...describe(bytes) };
        await writeFile(join(publicJs, fileName), bytes);
    }
    return { assets, sevenZip };
}

function describe(bytes) {
    return {
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        integrity: 'sha384-' + createHash('sha384').update(bytes).digest('base64'),
    };
}

async function* listFiles(root, directory = '') {
    const items = await readdir(join(root, directory), { withFileTypes: true });
    for (const item of items.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
        const name = directory ? directory + '/' + item.name : item.name;
        if (item.isDirectory()) yield* listFiles(root, name);
        else if (item.isFile()) yield name;
    }
}

async function computeAssetVersion(stage, archiveHash) {
    const digest = createHash('sha256');
    for (const source of [fileURLToPath(import.meta.url), join(project, 'bun.lock')]) {
        digest.update(await readFile(source)).update('\0');
    }
    digest.update(archiveHash).update('\0');
    for await (const name of listFiles(stage)) {
        digest.update(name).update('\0').update(await readFile(join(stage, name))).update('\0');
    }
    return appVersion + '-local-' + digest.digest('hex').slice(0, 12);
}

async function publish(built, site, scratch) {
    const backup = join(scratch, 'previous-site');
    let hasBackup = false;
    try {
        await rename(site, backup);
        hasBackup = true;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    try {
        await rename(built, site);
    } catch (error) {
        if (hasBackup) await rename(backup, site);
        throw error;
    }
}

const archiveFile = join(resourceRoot, 'client-res', 'werhdexp.mix');
const archive = await readFile(archiveFile).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    throw new Error('本地尤里资源缺少 client-res/werhdexp.mix，请检查资源目录配置。', { cause: error });
});
const archiveHash = describe(archive).sha256;
const archiveIdentity = {
    schemaVersion: 1,
    logicalName: 'werhdexp.mix',
    bytes: archive.length,
    sha256: archiveHash,
    crc32: crc32(archive),
    cacheName: 'app1_' + Buffer.from(archiveHash, 'hex').toString('base64url'),
    legacyCacheNames: [],
};

await mkdir(artifactRoot, { recursive: true });
const scratch = await mkdtemp(join(artifactRoot, 'build-'));
const stage = join(scratch, 'host');
const built = join(scratch, 'site');
const site = join(artifactRoot, 'site');
try {
    await cp(host, stage, { recursive: true });
    const simulation = join(workspace, 'src');
    for await (const name of listFiles(simulation)) {
        if (name.startsWith('browser/')) continue;
        const destination = join(stage, 'src', name);
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(join(simulation, name), destination, constants.COPYFILE_EXCL);
    }
    await writeFile(join(stage, 'tsconfig.json'), JSON.stringify({
        compilerOptions: { target: 'ES2022', useDefineForClassFields: false, jsx: 'react-jsx' },
    }));
    const { assets, sevenZip } = await copyRuntimeAssets(stage);
    const assetVersion = await computeAssetVersion(stage, archiveHash);
    const bootScript = (await readFile(join(stage, 'src', 'startup', 'boot.js'), 'utf8'))
        .replace('__RA2WEB_STARTUP_CONFIG__', JSON.stringify({ assetVersion, scriptPaths: ['js/app.js'] }));
    const browserNodeStub = join(stage, 'src/runtime/node-module-stub.ts');

    await build({
        configFile: false,
        root: stage,
        base: './',
        resolve: {
            alias: [
                { find: '#werhd-sim-core', replacement: join(stage, 'src/game/math/installTsSimCore.ts') },
                { find: /^three$/, replacement: join(dirname(fromWorkspace.resolve('three/package.json')), 'build/three.module.js') },
                { find: /^7z-wasm$/, replacement: join(sevenZip, '7zz.es6.js') },
                { find: /^(node:)?module$/, replacement: browserNodeStub },
            ],
        },
        define: {
            __WERHD_SIM_CORE__: '"ts"',
            __RA2WEB_ASSET_VERSION__: JSON.stringify(assetVersion),
            __RA2WEB_TOY_DIAGNOSTICS__: 'false',
            __RA2WEB_APP_ARCHIVE_IDENTITY__: JSON.stringify(archiveIdentity),
            __RA2WEB_WERHDEXP_SHA256__: JSON.stringify(archiveHash),
            __RA2WEB_RUNTIME_ASSETS__: JSON.stringify(assets),
        },
        plugins: [{
            name: 'local-yuri-boot',
            transformIndexHtml: {
                order: 'post',
                handler(html) {
                    return html
                        .replaceAll('__RA2WEB_STARTUP_ASSET_VERSION__', assetVersion)
                        .replace('/* __RA2WEB_STARTUP_RUNTIME__ */', () => bootScript);
                },
            },
        }],
        worker: { format: 'es' },
        build: {
            outDir: built,
            emptyOutDir: true,
            target: ['es2022', 'safari15.6'],
            assetsDir: 'js',
            chunkSizeWarningLimit: 5000,
            rollupOptions: {
                output: {
                    entryFileNames: 'js/app.js',
                    chunkFileNames: 'js/[name]-[hash].js',
                },
            },
        },
    });
    const files = {};
    for await (const name of listFiles(built)) files[name] = describe(await readFile(join(built, name)));
    const appPath = 'js/app.js';
    if (!files[appPath]) throw new Error('Missing Yuri application entry');
    const manifest = { schemaVersion: 1, appVersion, assetVersion, entries: { app: appPath }, files };
    await writeFile(join(built, 'version.json'), JSON.stringify(manifest, null, 2) + '\n');
    await publish(built, site, scratch);

    const receipt = { assetVersion, appPath, appSha256: files[appPath].sha256 };
    await writeFile(join(artifactRoot, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
    console.log('Yuri playable client prepared (' + assetVersion + ')');
} finally {
    await rm(scratch, { recursive: true, force: true });
}

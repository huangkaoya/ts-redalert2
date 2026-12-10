import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Plugin } from 'vite';

const contentTypes: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.wasm': 'application/wasm',
};

function isWithin(root: string, file: string): boolean {
    const relative = path.relative(root, file);
    return relative !== '' && !path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..';
}

function reply(req: IncomingMessage, res: ServerResponse, status: number, text: string): void {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : text);
}

async function serveFile(req: IncomingMessage, res: ServerResponse, directory: string, name: string, missingRoot: string) {
    const root = await realpath(directory).catch(() => undefined);
    if (!root) return reply(req, res, 503, missingRoot);
    const requested = path.resolve(root, name);
    if (!isWithin(root, requested)) return reply(req, res, 403, '路径超出尤里资源目录。');
    const file = await realpath(requested).catch(() => undefined);
    if (!file) return reply(req, res, 404, '找不到本地尤里文件。');
    if (!isWithin(root, file)) return reply(req, res, 403, '路径超出尤里资源目录。');
    const info = await stat(file).catch(() => undefined);
    if (!info?.isFile()) return reply(req, res, 404, '找不到本地尤里文件。');

    res.writeHead(200, {
        'Content-Type': contentTypes[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': 'no-cache',
        'Cross-Origin-Embedder-Policy': 'require-corp',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(file);
    stream.once('error', error => res.destroy(error));
    res.once('close', () => stream.destroy());
    stream.pipe(res);
}

function middleware(projectRoot: string) {
    const assets = path.resolve(projectRoot, process.env.YURI_PLAYABLE_RESOURCES ?? '.artifacts/yuri-assets');
    const site = path.join(projectRoot, '.artifacts', 'yuri-playable', 'site');
    const missingBuild = '本地尤里可玩构建还未准备。请先运行 bun run build:yuri-playable。';
    const missingAssets = '找不到本地尤里资源。请检查 .artifacts/yuri-assets 或 YURI_PLAYABLE_RESOURCES。';
    const mounts = [
        { prefix: '/yuri-play/res/werhdexp.mix', directory: path.join(assets, 'client-res'), missingRoot: missingAssets, exactFile: 'werhdexp.mix' },
        { prefix: '/yuri-play/res/overlay/', directory: path.join(assets, 'client-res', 'overlay'), missingRoot: missingAssets },
        { prefix: '/yuri-play/', directory: site, missingRoot: missingBuild, index: 'index.html' },
        { prefix: '/yuri-assets/v2/', directory: path.join(assets, 'v2'), missingRoot: missingAssets },
        { prefix: '/yuri-assets/map/', directory: path.join(assets, 'map'), missingRoot: missingAssets },
        { prefix: '/yuri-assets/client-res/race-hud/', directory: path.join(assets, 'client-res', 'race-hud'), missingRoot: missingAssets },
    ];

    return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url?.split(/[?#]/, 1)[0] ?? '';
        const mount = mounts.find(({ prefix, exactFile }) => exactFile ? url === prefix : url.startsWith(prefix));
        if (!mount && url !== '/yuri-play') return next();
        const address = req.socket.remoteAddress?.replace(/^::ffff:/, '');
        if (address !== '::1' && !address?.startsWith('127.')) {
            return reply(req, res, 403, '本地尤里入口只接受本机访问。');
        }
        if (url === '/yuri-play') {
            const query = new URL(req.url ?? '/', 'http://localhost').search;
            res.writeHead(308, { Location: '/yuri-play/' + query }).end();
            return;
        }
        if (!mount) return next();
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.setHeader('Allow', 'GET, HEAD');
            return reply(req, res, 405, '只支持读取尤里资源。');
        }
        let name: string;
        try {
            name = mount.exactFile ?? decodeURIComponent(url.slice(mount.prefix.length));
        } catch {
            return reply(req, res, 400, '尤里资源路径无效。');
        }
        if (name.includes('\0') || name.includes('\\')) return reply(req, res, 400, '尤里资源路径无效。');
        if (!name && !mount.index) return reply(req, res, 404, '请选择本地尤里文件。');
        void serveFile(req, res, mount.directory, name || mount.index!, mount.missingRoot).catch(() => {
            if (res.headersSent) res.end();
            else reply(req, res, 500, '读取本地尤里文件失败。');
        });
    };
}

export function yuriPlayableVite(): Plugin {
    return {
        name: 'local-yuri-playable',
        configureServer(server) {
            server.middlewares.use(middleware(server.config.root));
        },
        configurePreviewServer(server) {
            server.middlewares.use(middleware(server.config.root));
        },
    };
}

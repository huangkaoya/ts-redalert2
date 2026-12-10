import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { YuriSimulationProgress, YuriSimulationResult } from '@ra2web/yuri-simulation/browser';
import type { WorkerOutput } from './yuriSimulation.worker';
import './yuriDebug.css';

function progressLabel(progress: YuriSimulationProgress): string {
    switch (progress.stage) {
        case 'assets': return '正在读取本地资源';
        case 'setup': return '正在初始化地图和规则';
        case 'simulation': return `对局推进至第 ${progress.tick} 步`;
    }
}

export default function YuriSimulationDebug() {
    const worker = useRef<Worker | undefined>(undefined);
    const [resources, setResources] = useState<File[]>([]);
    const [overlay, setOverlay] = useState<File[]>([]);
    const [map, setMap] = useState<File>();
    const [seed, setSeed] = useState('1720000000000');
    const [ticks, setTicks] = useState('1200');
    const [running, setRunning] = useState(false);
    const [status, setStatus] = useState('');
    const [error, setError] = useState('');
    const [result, setResult] = useState<YuriSimulationResult>();

    useEffect(() => () => worker.current?.terminate(), []);

    function stop() {
        worker.current?.terminate();
        worker.current = undefined;
        setRunning(false);
    }

    function start(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!map || !resources.length || !overlay.length || worker.current) return;
        setError('');
        setResult(undefined);
        setRunning(true);
        setStatus('正在启动模拟');
        const active = new Worker(new URL('./yuriSimulation.worker.ts', import.meta.url), { type: 'module' });
        worker.current = active;
        active.onmessage = ({ data }: MessageEvent<WorkerOutput>) => {
            if (worker.current !== active) return;
            if (data.kind === 'progress') {
                setStatus(progressLabel(data.progress));
                return;
            }
            stop();
            if (data.kind === 'error') {
                setStatus('');
                setError(data.message);
            } else {
                setResult(data.result);
                setStatus('模拟完成');
            }
        };
        active.onerror = event => {
            if (worker.current !== active) return;
            stop();
            setStatus('');
            setError(event.message || '模拟进程启动失败');
        };
        active.postMessage({ resources, overlay, map, seed: Number(seed), ticks: Number(ticks) });
    }

    return <main className="yuri-debug" lang="zh-CN">
        <header>
            <a href={window.location.pathname}>返回游戏</a>
            <h1>尤里模拟调试</h1>
            <p>使用本地资源启动一场固定种子的遭遇战，查看脚本 AI 运行、对局结果和模拟校验值。</p>
        </header>
        <form onSubmit={start}>
            <fieldset disabled={running}>
                <label htmlFor="yuri-resource-folder">尤里资源目录 <code>v2/</code></label>
                <input id="yuri-resource-folder" type="file" multiple ref={element => { element?.setAttribute('webkitdirectory', ''); }}
                    onChange={event => setResources(Array.from(event.target.files ?? []))} />
                <label htmlFor="yuri-overlay-folder">引擎资源目录 <code>res/</code></label>
                <input id="yuri-overlay-folder" type="file" multiple ref={element => { element?.setAttribute('webkitdirectory', ''); }}
                    onChange={event => setOverlay(Array.from(event.target.files ?? []))} />
                <small>应包含 <code>werhdexp.mix</code> 和 <code>overlay/</code>。</small>
                <label htmlFor="yuri-map">遭遇战地图</label>
                <input id="yuri-map" type="file" accept=".map,.mpr,.yrm" required
                    onChange={event => setMap(event.target.files?.[0])} />
                <div className="yuri-debug-numbers">
                    <label>随机种子
                        <input type="number" step="1" required value={seed}
                            onChange={event => setSeed(event.target.value)} />
                    </label>
                    <label>模拟步数
                        <input type="number" min="1" max="15000" step="1" required value={ticks}
                            onChange={event => setTicks(event.target.value)} />
                    </label>
                </div>
                <button type="submit" disabled={!resources.length || !overlay.length || !map}>运行模拟</button>
            </fieldset>
            {running && <button type="button" onClick={() => { stop(); setStatus('模拟已停止'); }}>停止</button>}
        </form>
        <p role="status">{status}</p>
        {error && <p role="alert">{error}</p>}
        {result && <section aria-label="模拟结果">
            <dl>
                <dt>地图</dt><dd>{result.map}</dd>
                <dt>随机种子</dt><dd>{result.seed}</dd>
                <dt>实际步数</dt><dd>{result.tick}</dd>
                <dt>模拟校验值</dt><dd data-testid="yuri-hash">{result.hash.toString(16).padStart(8, '0')}</dd>
            </dl>
            <table>
                <thead><tr><th>玩家</th><th>阵营</th><th>资金</th><th>对象数</th></tr></thead>
                <tbody>
                    {result.players.map(player => <tr key={player.name}>
                        <td>{player.name}</td><td>{player.country}</td><td>{player.credits}</td><td>{player.objects}</td>
                    </tr>)}
                </tbody>
            </table>
        </section>}
    </main>;
}

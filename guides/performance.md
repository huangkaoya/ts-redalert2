# 红警 2 大地图与万级单位 · ts-redalert2 rendering benchmark

[中文首页](../README.md) · [English](../README.en.md) · [Three.js 特效 / Effects](effects.md) · [测试源码 / Test source](../src/test/rendering/scale.ts)

## 12,288 个对象需要多少次绘制？

在这组测试里，12,288 个共享几何体和材质的旋转方块全景入镜，只用 **12 次 WebGL 绘制调用**。放大四倍并平移视野后，每帧只提交 1,548 至 1,584 个实例，用 2 次绘制调用。场景里的对象总数保持不变。

**The test submits 12,288 rotating boxes in 12 draw calls at full view.** At 4× zoom, the camera pans across the same grid. The engine submits 1,548–1,584 instances in two calls per frame. This measures the batcher and browser frame pacing. The boxes share one geometry and material. The test excludes terrain, game assets, shadows, AI, pathfinding and combat.

## 测试结果 · Results

2026-12-16 · [Engine revision 1268ea7](https://github.com/huangkaoya/ts-redalert2/tree/1268ea75f0c7db25a84b0fd4ec97b61ff4f04bdf) · Apple M5 Max · macOS 27.0 · Chrome 159.0.8154.60 · Three.js 0.183.2 · WebGL 2 · 1280 × 720

| 视角 / View | 每帧提交数 / Instances | Draw calls | 平均 FPS / Runs 1, 2, 3 | p95 帧间隔 / Runs 1, 2, 3 |
| --- | ---: | ---: | --- | --- |
| 全景 / Full grid | 12,288 | 12 | 120.0 / 120.0 / 120.0 | 9.2 / 8.5 / 8.4 ms |
| 四倍平移 / 4× pan | 1,548–1,584 | 2 | 120.0 / 120.0 / 120.0 | 9.3 / 8.4 / 8.4 ms |

### 如何复测 · Reproduce

1. 按[快速开始](../README.md#快速开始)启动开发服务器。无需游戏素材。Start the [dev server](../README.en.md#run-locally). No game data is needed.
2. 打开同一地址下的 `/src/test/rendering/scale.html`，保持标签页可见，等到 `Complete`。Open that path on the same origin and keep the tab in the foreground until both views finish.
3. 刷新两次，共记录三轮。记下硬件、浏览器、刷新率和电源模式。Reload twice for three runs. Record the device, browser, display refresh rate and power mode.

每个视角预热 60 帧，再取 300 个 `requestAnimationFrame` 间隔。平均 FPS 等于总间隔数除以总秒数。p95 是按时长升序排列的第 285 个间隔。页面在计时区间外读回像素，检查画面是否实际绘出。切到后台会中止测试。

Each view warms up for 60 frames and measures 300 animation-frame intervals. Average FPS is the interval count divided by elapsed seconds. The 285th sorted interval is p95. A pixel check runs outside the timed loop. The browser and display can cap the result. Frame intervals include scheduling and CPU work and cannot isolate GPU time.

### 为什么全景只要 12 次调用？ · What sets the draw count?

[MeshBatchManager](../src/engine/gfx/batch/MeshBatchManager.ts) 按几何体、材质和绘制状态分组，每批最多 1,024 个实例。测试中所有方块兼容，因此 12,288 ÷ 1,024 = 12。相机周边沿用[世界场景](../src/engine/renderable/WorldScene.ts)的 128 像素余量，提交数包含一部分视野外的对象。

The batcher groups compatible meshes into batches of up to 1,024 instances. A [128-pixel margin](../src/engine/gfx/batch/paddedFrustum.ts) keeps nearby objects ready as the camera moves. Different materials, shadows and model parts can add draws in a game.

## 怎样验证一万单位的真实对局？ · Full-match protocol

实际对局把渲染、寻路、AI、碰撞和地图更新放在一起。维护团队对大地图和万级单位的流畅度反馈来自游玩体验。上表只量化了网格渲染这一项。

To benchmark a match, use the same replay, map and game speed across devices. Capture the following separately for a static view, a long camera pan and a mass movement order.

| 记录项 / Metric | 需要的上下文 / Context |
| --- | --- |
| 版本与场景 / Setup | 提交号、地图尺寸、录像时间点、阵营与 AI 数量 / commit, map dimensions, replay timestamp, sides and AI count |
| 单位 / Units | 全图存活数、当前可见数和移动数 / total alive, in view and moving |
| 显示 / Display | 设备、分辨率、缩放、阴影、浏览器 / device, resolution, zoom, shadows and browser |
| 流畅度 / Pacing | 各阶段至少 30 秒的平均 FPS、p95 帧间隔和每秒模拟步数 / average FPS, p95 interval and simulation ticks per second over at least 30 seconds per phase |

[内置性能测试](../src/tools/PerformanceTester.ts)还可用于排查拾取、视野和声音更新的耗时。The built-in performance tool measures individual subsystems. Report those timings separately from replay results.

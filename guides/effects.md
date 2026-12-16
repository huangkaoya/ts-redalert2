# 用 Three.js 调试红警 2 特效 · Editing effects in ts-redalert2

[中文首页](../README.md) · [English](../README.en.md) · [性能测试 / Performance](performance.md)

## 改一次受损冒烟效果，需要重新编译整个引擎吗？

启动 Vite 后，改一处粒子参数就可以回到浏览器看效果。这个例子只改变烟雾的视觉浓度，单位血量、伤害和触发条件保持原样。

1. **找到触发点。** [DamageSmokePlugin](../src/engine/renderable/entity/plugin/DamageSmokePlugin.ts) 观察单位状态，决定何时生成烟雾。顺着它打开 [DamageSmokeFx](../src/engine/renderable/fx/DamageSmokeFx.ts)，找到 `new SPE.Emitter`。
2. **只改一个变量。** 把 `opacity: { value: 0.5 }` 临时改为 `opacity: { value: 0.25 }`，保存。继续用原来的开发服务器，必要时刷新页面并重新创建场景。
3. **对照检查。** 在同一视角下观察同一类受损单位，确认烟雾变淡，出现时机保持一致。测试结束后把数值恢复为 `0.5`。

**English walkthrough.** Start the [development server](../README.en.md#run-locally) once. Follow the damage-state plugin to the emitter above. Lower opacity from `0.5` to `0.25`, save and recreate the same scene if the page reloads. The smoke should look lighter at the same damage level. Restore the value after comparing. You can repeat this without generating a production bundle.

### 改一次特效会写多少构建文件？ · Build cost

在 Apple M5 Max 上用 Bun 1.3.13、Node.js 24.15.0 和 Vite 8.0.1 测试。依赖安装好后，先运行一次 `bun run build`，再连续运行三次。Vite 报告的三次打包时间为 **222、218、223 毫秒**。这组数据不含依赖安装、独立类型检查或资源导入。

开发时用 `bun run dev --host 127.0.0.1` 启动服务。按上例修改烟雾透明度，Vite 触发了页面刷新，开发服务器返回了新参数。恢复源码后检查 `dist/`，120 个已有文件的内容和修改时间均未改变。这个检查只覆盖发布目录，依赖缓存、浏览器存储和编辑器仍会写入磁盘。

On an Apple M5 Max, three warm Vite production builds took 222, 218 and 223 ms as reported by Vite. Editing the smoke emitter during development triggered a page reload. The dev server served the changed opacity without rewriting any of the 120 existing files in `dist/`. This check covers the build directory only. Installation, caches and browser storage can still write to disk.

## 从画面找到代码 · Where to edit

| 画面 / Effect | 入口 / Source | 观察点 / What to compare |
| --- | --- | --- |
| 火花 / Sparks | [SparkFx](../src/engine/renderable/fx/SparkFx.ts) | 粒子寿命、数量上限 / lifetime and particle budget |
| 拖尾 / Trails | [LineTrailFx](../src/engine/renderable/fx/LineTrailFx.ts) | 颜色、消退速度 / color and fade |
| 水面尾迹 / Wakes | [ShipWakeTrailPlugin](../src/engine/renderable/entity/plugin/ShipWakeTrailPlugin.ts) | 移动与停止时的切换 / motion and idle transitions |
| 光照和阵营色 / Lighting and team colors | [PalettePhongMaterial](../src/engine/gfx/material/PalettePhongMaterial.ts) | 同一模型在不同光照下的颜色 / compare one model under different lighting |
| 体素与精灵 / Voxels and sprites | [VXL](../src/tools/VxlTester.ts) · [SHP](../src/tools/ShpTester.ts) | 动画帧、方向和轮廓 / frames, orientation and silhouette |

无需游戏资源也可以运行 `bun run test:rendering`。要检查浏览器实际绘制的像素，打开开发服务器的 `/src/test/rendering/browser.html`。该页面对比实例化和普通网格的颜色、透明度、裁剪与阴影。

Run `bun run test:rendering` without game assets. For a browser pixel comparison, open `/src/test/rendering/browser.html` on the development server. It checks instancing against individual meshes for color, opacity, clipping and shadows.

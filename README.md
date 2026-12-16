# ts-redalert2 · 红色警戒 2 与尤里的复仇网页版引擎

[English](README.en.md) · [快速开始](#快速开始) · [像素红警](#像素红警) · [尤里的复仇支持进度](#尤里的复仇支持进度) · [Three.js 特效开发](guides/effects.md) · [万级对象性能测试](guides/performance.md)

**ts-redalert2 是用 TypeScript 和 Three.js 开发的开源网页版即时战略（RTS）引擎。** 它在浏览器里重现《命令与征服：红色警戒2》（红警2 / RA2）的玩法，支持遭遇战、录像回放和弹幕互动对战。你可以保留经典画面，也可以切换到「像素红警」，拉近镜头看坦克压过草地、涉水上岸。《尤里的复仇》（YR）兼容性仍在开发中。游玩时请自行导入正版游戏资源。

**ts-redalert2 is an open-source browser RTS engine for Command & Conquer: Red Alert 2.** This TypeScript reimplementation uses Three.js and WebGL 2 for rendering, React for the interface and Vite for development. Yuri's Revenge support is in progress. [English setup and compatibility guide →](README.en.md)

![ts-redalert2 网页红警运行演示 · Red Alert 2 browser gameplay](https://github.com/user-attachments/assets/d83f6001-d426-4d49-98a6-8282addc898d)

## 为什么用它开发网页红警

| 想做的事 | 开发方式 |
| --- | --- |
| 快速改界面，减少编译等待和磁盘写入 | 启动一次 Vite，按需转换模块。修改 React 面板或样式时可热更新，不用每次都把整个游戏重新打包到 `dist/`。[一次特效修改实测](guides/effects.md)没有重写发布目录里的任何文件。 |
| 用 Three.js 做特效 | 从[受损冒烟](src/engine/renderable/fx/DamageSmokeFx.ts)、[火花粒子](src/engine/renderable/fx/SparkFx.ts)或[运动拖尾](src/engine/renderable/fx/LineTrailFx.ts)入手。可以单独改透明度、颜色和持续时间。 |
| 绘制大地图与密集单位 | [地形层](src/engine/renderable/entity/map/MapTileLayer.ts)把地块合进纹理图集并合并几何体。[网格批处理](src/engine/gfx/batch/MeshBatchManager.ts)把相同模型分组，跳过视野外且无需投射阴影的实例。 |
| 调试规则和回放 | [模拟逻辑](src/game/)、[录像数据](src/network/gamestate/Replay.ts)和[画面表现](src/engine/renderable/)各有入口。可以先跑模拟测试，再到浏览器检查效果。 |

### 万级单位和大地图能跑多快？

维护团队反馈，在万级单位和大地图场景中，操作依然流畅。为了让大家能在自己的设备上验证渲染开销，仓库提供了一个无需游戏资源的测试页。

在 Apple M5 Max、Chrome 159、1280 × 720 的三轮测试中，**12,288 个旋转方块全部入镜时，每帧只需 12 次绘制调用**。三轮平均帧率均约 120 FPS。放大四倍并横移视野时，每帧提交 1,548 至 1,584 个实例，绘制调用降至 2 次。

这是可以在浏览器复现的渲染测试。真实遭遇战还要计算单位寻路、AI、碰撞并绘制地形和特效。评估一万个单位在大地图上的流畅度时，需要同时测帧间隔与模拟速度。[查看逐轮数据、适用范围和实战测试方法](guides/performance.md)。

## 快速开始

准备 Git、[Bun](https://bun.sh/) 1.3+ 和 [Node.js](https://nodejs.org/) 22.12+，推荐使用支持 WebGL 2、Web Audio 和文件系统访问的桌面版 Chrome 或 Edge。

```bash
git clone https://github.com/huangkaoya/ts-redalert2.git
cd ts-redalert2
bun install --frozen-lockfile
bun run dev --host 127.0.0.1
```

1. 打开终端显示的本地 HTTPS 地址，默认端口为 `4000`。
2. 按资源导入提示选择自己的《红色警戒 2》游戏文件夹。[导入器](src/engine/gameRes/GameResImporter.ts)会查找 `ra2.mix`、`language.mix` 和 `multi.mix`，音乐文件 `theme.mix` 可选。
3. 进入遭遇战，选择地图、阵营和电脑对手。只想试试渲染时，在同一开发服务器打开 `/src/test/rendering/scale.html`，无需导入游戏资源。

## 像素红警

在主菜单的 **选项 → 图形设置** 中勾选 **高清像素风**，再开始对局或播放录像。用鼠标滚轮可将战场放大至 5 倍。这个选项默认关闭，回到主菜单即可切换。

![像素红警实机动图，犀牛坦克在「岛屿之战」中驶入浅滩，溅起水花后爬上对岸](guides/media/pixel-red-alert.gif)

*「岛屿之战」实机录制。每次只指定对岸的目的地，犀牛坦克会自行选路，驶入浅滩时减速，爬上岸后再加速。*

像素模式使用 [ply2d](https://github.com/danielwh2/ply2d) 绘制体素单位。温带草地会随风摆动，车辆和旋翼会扰动草叶，矿石会随采集减少。[树木、阴影和矿石图集](src/engine/ply2d/art)随仓库提供，加载失败时对应图层会使用原版素材。游戏文件仍需自行导入。

**只有本地单人遭遇战会启用坦克涉水。** 浅滩从可通行的岸边向水中延伸最多两格，沙滩作为入口。履带车辆以基础速度的 45% 涉水。如果走陆路更快，坦克仍会绕行。深水、桥面、步兵和舰船沿用原规则。

关闭开关后新开的对局和所有联机对局均沿用原版通行规则。回放按录制时的规则运行，不受当前画面设置影响。启用涉水的录像需要支持此规则的客户端，旧录像仍可播放。

## 尤里的复仇支持进度

公开主分支默认运行 **Red Alert 2**。[引擎配置](src/engine/Engine.ts)已区分尤复的地形和 `md` 文件名，[虚拟文件系统](src/data/vfs/VirtualFileSystem.ts)也有 `ra2md.mix`、`langmd.mix` 等读取逻辑。目前这部分仍在开发，尚未验证完整的尤复战役、阵营或第三方 MOD 兼容性。

## 开发与测试

日常改动用 `bun run dev` 就能预览。Vite 会更新受影响的模块，部分引擎改动会触发整页刷新。安装依赖、缓存和发布构建仍会写入磁盘。只想对比特效，可以照着[三步修改烟雾透明度](guides/effects.md)操作。

| 命令 | 用途 |
| --- | --- |
| `bun run test:sim` | 检查模拟规则和指令处理 |
| `bun run test:rendering` | 检查实例变换、视锥裁剪和阴影 |
| `bun run typecheck:entry` | 检查应用入口的 TypeScript 类型 |
| `bun run build` | 生成可发布的 `dist/` |
| `bun run preview` | 本地预览已构建的文件。先停止占用同一端口的开发服务器。 |

开发模式下，[测试入口](src/gui/screen/mainMenu/main/TestEntryScreen.ts)提供 VXL、SHP、音频、建筑、载具、步兵、飞行器、移动和场景测试。提交前请运行类型检查、构建，以及改动对应的回归测试。

### 从哪里读源码？

| 主题 | 入口 |
| --- | --- |
| 红警 2 资源格式 | [MIX](src/data/MixFile.ts) · [SHP 精灵](src/data/ShpFile.ts) · [VXL 体素](src/data/VxlFile.ts) · [HVA 动画](src/data/HvaFile.ts) · [TMP 地形](src/data/TmpFile.ts) · [地图](src/data/MapFile.ts) |
| 游戏逻辑 | [单位与建筑](src/game/gameobject/) · [INI 规则](src/game/rules/) · [地图触发器](src/game/trigger/) · [AI](src/game/ai/) |
| Three.js / WebGL | [世界场景](src/engine/renderable/WorldScene.ts) · [材质](src/engine/gfx/material/) · [批处理](src/engine/gfx/batch/) · [粒子与特效](src/engine/renderable/fx/) |
| React 与互动 | [主菜单](src/gui/screen/mainMenu/) · [游戏 HUD](src/gui/screen/game/) · [录像](src/gui/screen/replay/) · [弹幕互动测试](src/tools/LiveInteractionTester.ts) |

## 游戏画面


![ts-redalert2 游戏截图 1 · Red Alert 2 in the browser](https://github.com/user-attachments/assets/f146dc1c-ca15-456a-a8f0-4b43f2d431e8)

![ts-redalert2 游戏截图 2 · Red Alert 2 in the browser](https://github.com/user-attachments/assets/a23760df-e679-4b32-a9a2-ca51c214c420)

![ts-redalert2 游戏截图 3 · Red Alert 2 in the browser](https://github.com/user-attachments/assets/4781f451-7a51-45e2-919b-cbcb8bbd727a)

## 项目来源与声明

免责声明：这是基于《红色井界》RA2WEB www.ra2web.com 的分析而开发，并意图基于最新的react和three版本进行重构。但请注意，本项目与运行在 www.ra2web.com 站点上的版本无关。

本项目的目标并不是去对齐另一个闭源的项目，亦不会支持利用开源的方式帮助给闭源项目提供外挂、破坏游戏公平的行为。

本项目原则上不涉及对《红色警戒2》官方分发版本的逆向、反编译或者代码抄袭，亦坚决拒绝直接声称使用AI工具对《红色警戒2》项目进行逆向、反编译转录而生成的代码合入，仅在部分介绍文字使用了“红警”“红色警戒”或者“命令与征服”的字样作为介绍使用，如您是“红警”“红色警戒”或者“命令与征服”的版权相关方，认为不妥，可以随时联系我们删除。

本项目的 VXL 渲染借鉴了 OpenRA。MIX 加解密使用了 XCC 的 `mix_decode.cpp`（Olaf van der Spek，GPL-3.0 或更高版本）。按这些许可证的要求，本项目必须采用 GPL-3.0 或更严格的许可证，因此本项目使用 GPL-3.0。

### Disclaimer

This project is developed based on analysis of RA2WEB([www.ra2web.com](https://www.ra2web.com)), with the intention of refactoring it using the latest versions of React and Three.js. Please note that this project is independent of the build hosted at [www.ra2web.com](https://www.ra2web.com).

This project is not aimed at aligning with another closed-source project, nor will it support using open-source means to create cheats for closed-source projects or undermine fair gameplay.

In principle, this project does not involve reverse engineering, decompilation, or code plagiarism of the official distributed release of *Command & Conquer: Red Alert 2*. We firmly reject merging code generated by claiming AI tools were used to reverse-engineer or transcribe decompiled assets from *Red Alert 2*. The terms "Red Alert", "Command & Conquer" are only used in descriptive text for introductory purposes. If you are a rights holder for "Red Alert" or "Command & Conquer" and object to such usage, you may contact us at any time to request removal.

VXL rendering in this project draws inspiration from OpenRA. MIX encryption and decryption is implemented based on `mix_decode.cpp` from XCC (Olaf van der Spek, GPL-3.0 or later). Pursuant to the requirements of these licenses, this project must be licensed under GPL-3.0 or a stricter license; accordingly, this project is released under GPL-3.0.

## 许可证

本项目基于GNU General Public License v3.0（GPL-3.0）许可证开源。详见 [LICENSE](LICENSE) 文件。

### 重要说明
- 可以自由使用、修改和分发，但禁止商用
- 必须保留版权声明和许可证文本
- 任何衍生作品必须使用相同的 GPL-3.0 许可证
- 必须提供源代码，包括修改后的版本
- 不能将 GPL 代码集成到专有软件中

**注意：** 本项目仅用于学习和研究目的，只维护引擎部分。红色警戒2游戏副本是EA公司的知识产权，导入美术素材时请确保拥有合法的游戏副本。

**NOTE:** This project is for educational and research purposes only, and only maintains the engine component. Copies of *Command & Conquer: Red Alert 2* are intellectual property of Electronic Arts (EA). Please ensure you own a legitimate copy of the game before importing its art assets.

## 致谢 Special Thanks

- Chronodivide
- 《红色井界》RA2WEB.COM
- Three.js 社区
- React 团队
- TypeScript 团队
- 相关开源依赖维护者
- 红警2/命令与征服/心灵终结/尤里的复仇 玩家社区

---

本项目仅供学习研究使用，不用于商业目的。

---

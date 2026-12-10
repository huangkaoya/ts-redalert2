# 尤里模拟层

尤里的游戏逻辑位于 `src/game`，可玩界面和渲染器位于 `playable/`。遭遇战支持脚本简单、中等、冷酷。尤里调试入口在独立 Worker 中使用同一套模拟层。项目的两个客户端分别使用各自版本的 Three.js。

## 直接进入对局

在根目录运行 `bun install --frozen-lockfile`。将已有的合法尤里资源包放在 `.artifacts/yuri-assets/`，目录结构如下。

```text
.artifacts/yuri-assets/
  v2/
  map/
  client-res/
    werhdexp.mix
    overlay/
```

运行 `bun run build:yuri-playable`，再运行 `bun run dev`。打开首页的「直接开玩尤里」，或在本机开发地址下访问 `/yuri-play/?start=skirmish`。也可以在构建和启动时通过同一个 `YURI_PLAYABLE_RESOURCES` 环境变量指定其他本地资源目录。生成的客户端位于 `.artifacts/yuri-playable/`。

## 浏览器调试

在项目根目录运行 `bun run dev`。访问 `/?test=yuri-simulation`，选择本地尤里资源包的 `v2/` 目录、含有 `werhdexp.mix` 与 `overlay/` 的 `client-res/` 目录，以及一张遭遇战地图。运行结束后页面显示对局推进的步数、玩家状态和模拟哈希。用相同资源、地图和种子重复运行，可以比对哈希。

## 命令行验证

```sh
bun run typecheck:yuri
bun run test:yuri --resources /path/to/yuri-resource-pack \
  --overlay /path/to/runtime/res \
  --retail /path/to/retail-game
```

`--resources` 指向包含 `v2/` 和 `map/` 的本地资源包，`--retail` 用于原版战役测试。可加 `--report-dir` 保存对局验收记录。测试通过普通模拟工厂和行动队列推进原版资源对局，覆盖战役、遭遇战、AI、停靠、脑车过载、重复占领及录像。

模拟源码沿用尤里项目的类字段初始化语义 `useDefineForClassFields: false`。新增独立的模拟构建入口时，应使用本包的 `tsconfig.json`。

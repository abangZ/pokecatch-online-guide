# PokeCatch Online 实测攻略站

基于 VitePress 构建的静态攻略站，数据由上层目录的模拟结果同步生成，不包含原版游戏脚本。

## 我的 Box 与交换异色

「我的 Box」接受游戏导出 JSON（包含 fmt 2 压缩存档）、本机存档 JSON 和精简 Box。也可从游戏助手点击「发送到攻略站」，在新标签页核对预览。确认后「交换异色」自动读取已登记的异色。手动勾选独立保存，切换来源不会改写 Box。

「超级进化 → 存档分析」按颜色列出缺石和固定序列的剩余次数。使用中的石头计入持有。旧 Box 需用新版导出书签、助手 1.0.17 或游戏存档重新导入。训练家标识仅在本地计算时使用，不写入精简 Box。

全地区模式为每个换入目标选择一条可走的进化路线。先比较新增种数、可升档地区数和单区补齐下一档的最大比例，再比较稀有度和进化条件。各行独立计算，分支不叠加。仅估算图鉴收益，实际挂单、交换额度和进化道具以游戏为准。

## 数据版本与首领参数

本地同步基于上游攻略站 v1.1.0。图鉴与超级进化资料沿用 0.6.351，模拟器基础规则、章节和回放样本沿用 0.6.342。精英 I–V、异色挑战、代欧奇希斯四种形态与传说超级团体战 HP 单独从 0.6.354 提取。来源记录在 `win-targets.json` 的 `challengeSource` 和 `mega-guide.json` 的 `legendHpSource`。旧版实测路线与评分仍按各自数据版本展示。

使用外层项目的离线引擎复核时，在临时目录保留 `sim/fetch.mjs`、`sim/core/engine.mjs` 的目录结构，在该目录运行 `node sim/fetch.mjs`。然后从站点目录运行 `node scripts/sync-challenge-data.mjs /path/to/temp/sim/core/engine.mjs`。脚本要求游戏包指纹与 `elite-full.json` 匹配，并核对基础战斗常量。游戏包和存档均不放入站点仓库。

## 本地开发

```bash
npm install
npm run dev    # 启动本地预览
```

## 构建静态产物

```bash
npm run build
```

构建输出位于 `docs/.vitepress/dist/`。默认使用仓库里的游戏版本。若要指向本地引擎，显式指定 `LOCAL_GAME_CACHE_DIR`。仅在具备完整模拟数据时使用 `npm run sync` 或 `npm run build:full`，它们会重新生成数据。

本分支保留 v0.6.251 养成路线和 v0.6.252 核心评分。核心名单由上游 `corePools.data.ts` 提供，实测分数在 `corePriority.ts` 中按成员编号关联。书签和助手共用 `shared/box-export.mjs`，调整字段后需重新构建助手。

## 重算养成路线

在本目录运行以下命令。模拟使用上层目录的本地游戏引擎、边际收益样本和 Python SciPy。

```bash
node ../sim/analyzers/growth-first-clear.mjs
node ../sim/analyzers/growth-first-clear.mjs --all
node ../sim/analyzers/marginal-v4-baseline-detail.mjs
node ../sim/analyzers/marginal-v4-parallel.mjs 16 12
node scripts/build-growth-route.mjs
npm run build
```

路线从满级非闪 R0 开始。开局阵容包含盖诺赛克特本体和火焰卡带。其余六个精英形态按首通顺序加入候选阵容。每个工作日口味与周末模式各使用 28 个战斗种子，按一周内的出现比例加权。首领里程碑以到达 R5 的样本比例至少 80% 为准。精英首通配置需在 200 场验证中获胜至少 3 场。路线推进时按当时的整队配置复测，并依次检查卡带阶位。

求解器按历史边际收益分批筛选下一步，用当前队伍实测候选，并比较直接升级与投入几步后解锁新形态的收益。宝石积累速度按当前地下碎片期望相对开局的比例估算，进阶后按练回满级评估战力。页面展示这组假设下的推荐顺序。

解锁收益使用相同的队员等级、进阶和口味配置对照。地下通道同时优化 12 支队伍，比较允许和禁用新形态时的总碎片差。页面只列出首通时能提升收益且用到新形态的阵容。

## 更新每日异色团体战池子

首页按巴黎日期读取站内记录。如果当天名单缺失、六区不全或站内记录加载失败，首页会直接从游戏公开日历（DayFile）读取当天的六区首领。浏览器不发送登录信息。日期、地区和图鉴编号通过校验后，名单会显示在首页和历史记录中。

页面可见时，若当天名单或历史记录尚未加载成功，首页会每分钟重试一次。巴黎时间跨日后，首页会重新读取记录。读取失败时，页面会标明上次成功获取的名单日期。

GitHub Actions 负责保存历史记录并发布网站。无需登录游戏或启动本地电脑。

- 计划每天巴黎时间 00:17 首次同步（北京时间夏令时 06:17、冬令时 07:17）。定时触发使用 UTC 22:17、23:17、23:47 和 02:17，覆盖夏冬令时和延迟发布。GitHub 可能延迟执行。
- 当天已有记录时，定时任务直接跳过。日期不符、地区不全、图鉴编号或异色头像无效时，任务失败并保留原记录，下一次定时触发会重试。
- 手动运行时留空所有参数，可立即获取并核对当天名单；若与已发布的名单冲突，自动同步会停止。本地可用 `npm run raids:update -- --auto --dry-run` 预览。

在 GitHub 仓库的 **Actions → Update Daily Shiny Raids → Run workflow** 中选择 `main`，任选一种录入方式。

- 在 `raid_json` 中粘贴完整的 `raid_today` 响应或按日期分组的 JSON，可一次补录多天。
- 在 `ids` 中按关都、城都、丰缘、神奥、合众、卡洛斯的顺序填写 6 个图鉴 ID 或宝可梦名称。也可以分别填写 `kanto` 到 `kalos`。

本 fork 保留现有 GitHub Actions 工作流。若名单有变化，工作流会将 `docs/public/data/daily-raids.json` 更新到本仓库的 `main`，并部署对应提交。没有变化时跳过提交和部署。

单日录入可填写 `date`，格式为 `YYYY-MM-DD`，留空时使用巴黎当天日期。

本地使用 Node.js 22。在仓库根目录运行以下命令。加 `--dry-run` 可先查看校验结果。

```bash
npm run raids:update -- --date 2026-12-08 --ids "16,161,327,431,504,701" --dry-run
npm run raids:update -- --file ./raid_today.json
```

## 部署到 GitHub Pages

在仓库 Settings → Pages 中选择 **GitHub Actions**。推送到本仓库的 `main` 后，`.github/workflows/deploy.yml` 会执行 `npm ci` 和 `npm run build`，并按仓库名设置 `SITE_BASE`。构建命令为 VitePress 提供 6 GiB 的 Node.js 堆上限。

也可在 Actions 中手动运行 **Deploy Guide Site to GitHub Pages** 重新发布。

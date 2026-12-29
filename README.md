# 大富翁4 重制版 · Windows 局域网版

[下载 Windows x64 免安装包](https://github.com/4BDENforbidden/rich4-renew-app/releases/latest) · [更新记录](CHANGELOG.md)

本分支基于上游 v1.4.2 修改。**联机仅限同一局域网**，不连接原版公网房间。只有房主需要下载 ZIP，并在电脑上备好 Rich4 重制版的完整游戏素材。压缩包包含运行环境，不含原游戏素材和存档。

### 房主开房

1. 完整解压 ZIP，打开解压后的 `Rich4-LAN` 文件夹。把已有重制版的 `Rich4.exe` 拖到里面的 **启动局域网.cmd** 上。也可将整个 `Rich4-LAN` 文件夹放在 `Rich4.exe` 旁边，以后直接双击启动脚本。
2. 在浏览器打开窗口显示的本机网址，选「派对模式 → 建立房间」。地图第一页有「三帆湾・三人快局」。
3. 把窗口显示的**局域网网址**和**房间码**发给朋友。游戏期间保持窗口开启，结束时按 Ctrl+C。

### 朋友加入

电脑或手机连上同一局域网，浏览器打开房主分享的网址，选「派对模式 → 进入房间」并输入房间码。无需安装客户端。房主的 `127.0.0.1` 地址只能在房主本机使用。

### 从源码运行和打包

房主在 `game` 目录运行 `npm ci`，按下方说明准备好 `public/assets` 中的本地素材。已有 Windows 安装的玩家也可以将安装目录 `resources/dist/assets` 下的 `maps`、`orig`、`hd`、`ground`、`audio` 五个目录链接到 `game/public/assets` 下的同名位置。

- 双击根目录的 **启动局域网.cmd**，或在 `game` 目录运行 `npm run lan`。
- 在 Windows x64 上双击 **打包局域网.cmd**，或在 `game` 目录运行 `npm run package:lan`。使用带 LICENSE 文件的 Windows x64 版 Node.js，生成的 ZIP 和校验文件位于 `game/release`。
- 房主会在局域网内提供游戏网页、素材和房间中继，请在可信的私人网络中使用。

## 本版玩法

**三帆湾・三人快局** 在「派对模式 → 建立房间」的地图第一页，单机也可从「开始游戏 → 自制地图」进入。新房间默认补满 3 人，三位玩家到齐后无需电脑。每人默认现金 5 万、存款 5 万，电脑补位也一样。把「总资金」调到 15 万，现金和存款就各为 7.5 万。默认回合制快节奏，联机每次操作限时 20 秒。第 60 个游戏日结束时按总资产决胜，也可以提前淘汰对手。房主可以调整这些设置。

环岛公路共 48 格，8 条街各有 3 块住宅地，另有 4 块大型用地。银行和道具店各 2 处，保留医院、监狱、新闻、命运、彩票、魔法屋、小游戏、股市和赌场。

**房间人数** 最多 4 人，真人和电脑合计，协同作战同样适用。观众不占玩家席位。

**赌场** 在顶部「股市」右边，掷骰前可以进入。轮盘、黑杰克和赛马均可输入任意正整数金额，最多使用当前现金。也可点快捷金额或「全额」，再按下注、发牌或买票确认。轮盘和黑杰克每人每天各一局，离开未下注的牌桌不计次数。

- 欧式单零轮盘可以押单号、区间、红黑、单双或大小。单号净赢 35 倍，区间净赢 2 倍，其余净赢 1 倍。0 只中单号。
- 黑杰克可要牌、停牌，起手两张且现金足够时可加倍再取一张。庄家满 17 点停牌。起手 21 点胜出净赢 1.5 倍，普通胜局净赢 1 倍，平手退回本金。
- 赛马在第 10、20、30 天等每满 10 个游戏日时结算。每人每期可买一张马票，购票即扣款。六匹马机会相同，押中冠军且未破产的玩家连本领回 5 倍。无人购票时跳过比赛画面。

**卡片和道具** 常驻地图下方。点图标直接使用，需要选目标或点数时再选择。相同物品显示总数，被动卡标记为「自动」。栏位放不下时可以横向滑动或使用鼠标滚轮。

## 上游项目说明

大富翁4是我童年最喜欢的游戏，现在闲着没事的时候，我还是喜欢拿出来玩上一会。一玩就很容易沉浸进去。
4代的成功，让我对接下来推出的5代大感失望。
本来他可以把4代美化一下，游戏机能更新一下，就可以算得上是一个很棒的游戏了。
但他却偏偏选择发售他们认为很好玩的新的游戏机制。

既然他们不懂得做游戏，那么就由我来做吧。
高解析度重制版的 App 源码：Vite + TypeScript 遊戲本體，Capacitor 打包成 iOS App。
規則依原版反組譯還原（見 `docs/rules/`），另有新玩法「大富豪模式」（東京／大阪／札幌／九州／沖繩 12 人全國戰）。

同时也增加了新地图新玩法——歌舞伎町。在夜生活的世界里，有一套独立的事件系统与建筑风格。
更多的玩法，等我想到了就慢慢的更新。

完整素材（原版提取、高清重繪、地圖、地表、音效）不放進 Git，放在 Releases 的 `rich4-assets.tar`；地圖製作與生圖工具不在這裡。

## 游戏截图

| | |
|:---:|:---:|
| <img src="screenshots/01-title.jpg" width="420" alt="标题画面"><br>标题画面 | <img src="screenshots/02-classic-taiwan.jpg" width="420" alt="原版台湾地图"><br>原版台湾地图 |
| <img src="screenshots/03-tokyo.jpg" width="420" alt="东京"><br>东京（大富豪模式五城之一） | <img src="screenshots/04-kabukicho.jpg" width="420" alt="歌舞伎町"><br>新地图：歌舞伎町 |
| <img src="screenshots/05-jiqing-tiananmen.jpg" width="420" alt="激情岁月"><br>新地图：激情岁月 | <img src="screenshots/06-lottery.jpg" width="420" alt="乐透彩券行"><br>乐透彩券行 |
| <img src="screenshots/07-missile-film.jpg" width="420" alt="飞弹动画"><br>道具和高级卡片的电影动画 | <img src="screenshots/08-party-taunt.jpg" width="200" alt="派对模式"><br>派对模式：联机对战与嘲讽 |

下载：[最新版安装包](https://github.com/iam567/rich4-renew-app/releases/latest)（安卓 APK、iPhone IPA、Windows、Mac）

## 目錄
- `game/src/core` 規則引擎（回合、地產、股票、卡片、道具、事件、大富豪模式）
- `game/src/ui` 畫面與動畫
- `game/ios` iOS 工程、`game/android` 安卓工程（Capacitor 7）
- `game/scripts` 素材連結、打包、安裝到 iPhone
- `docs/rules` 規則文件

## 執行
```bash
cd game
npm install
# 素材：下載 Releases 裡的 rich4-assets.tar（和 .sha256），檢查後解壓到 game/public
gh release download assets -p 'rich4-assets.tar*'
shasum -a 256 -c rich4-assets.tar.sha256
mkdir -p public && tar -xf rich4-assets.tar -C public
npm run dev
npm test
npm run ios      # 打包並安裝到已連接的 iPhone
npm run package  # 出安裝包到 game/release/：安卓 APK（可直接安裝）＋ 未簽名 iOS IPA
```

## 授權
GPL-3.0-or-later（規則研究引用 mytbk/rich4，見 `THIRD_PARTY.md`）。Releases 裡的大富翁4 原遊戲資源及其重繪不在此授權範圍，僅供私人使用。

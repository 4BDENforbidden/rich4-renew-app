# 大富翁4 重制版 · Windows 好友联机版

[下载 Windows x64 免安装包](https://github.com/4BDENforbidden/rich4-renew-app/releases/latest) · [更新记录](CHANGELOG.md)

只有房主需要下载。完整解压后，把本机已安装的重制版 `Rich4.exe` 拖到 `Rich4-Friends` 文件夹内选定的启动脚本上。也可以将整个 `Rich4-Friends` 文件夹放在 `Rich4.exe` 旁边，以后双击脚本。以普通用户运行即可。压缩包自带运行环境，不含原游戏素材和存档。

## 异地朋友联机（试用）

1. 房主使用 **启动好友联机.cmd**，只在自己电脑上打开窗口显示的管理网址。请勿分享此网址或启动窗口截图。
2. 点「打开游戏」，在新标签页选择「派对模式 → 建立房间」。回到房主管理页，点「生成邀请 → 复制链接」。每位朋友一条链接，分别私发。
3. 朋友用电脑或手机浏览器打开完整链接，点「申请加入」。把六位核对码私聊发给房主。房主对照管理页的数字，确认相同后点「批准」。朋友会自动加入，无需另装客户端。链接在 10 分钟内可申请一次，申请后请在 5 分钟内批准。
4. 管理页可以撤销邀请或断开已批准的朋友。结束时点「关闭隧道和游戏服务」，也可以在启动窗口按 Ctrl+C。单独关闭浏览器不会停止服务。

**为了玩家安全与隐私，本版移除了联机名片和地图发布页的联系方式功能。** 游戏不再自动把以前填写的微信号等资料带进房间。仍请避免在昵称、聊天和地图说明里填写私人信息。

好友模式单独运行，房主管理、房主游戏和访客入口分别监听本机回环地址。只有访客入口连接 Cloudflare，不提供 `/lan` 发现接口、公开大厅、围观和文件上传。访问游戏网页、素材及实时连接都需要通过审批。访客可以保存已收到的游戏内容，撤销邀请无法收回这些内容。

好友模式的游戏服务使用 Node.js 权限限制，只允许读取运行代码、游戏前端和指定素材目录，不授予文件写入或子进程权限。网页请求只能匹配启动时登记的资源，跳过链接和非游戏类型。不要在素材目录内放私人文件。进程权限限制不等同于操作系统沙箱。

[Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) 会处理经过隧道的流量。临时网址每次重开都会变化，服务不保证可用性。房主注册隧道成功后，朋友所在的网络仍需能访问 `trycloudflare.com`。如果浏览器无法完成 HTTPS 连接，可改用同一局域网联机。

## 同一局域网

房主用 **启动局域网.cmd** 打开本机网址，选「派对模式 → 建立房间」，将「同一局域网」网址和房间码发给朋友。朋友在浏览器选「派对模式 → 进入房间」。这个入口不运行 Cloudflare，也没有逐人审批，请仅在可信私人网络内使用。`127.0.0.1` 仅供房主本机使用。

## 从源码运行和打包

在 `game` 执行 `npm ci`，将重制版 `resources/dist/assets` 中的 `maps`、`orig`、`hd`、`ground`、`audio` 五个目录链接到 `public/assets` 的同名位置。
- 执行 `npm run lan` 启动局域网。打包后也可以执行 `npm run friends` 使用缓存的 Cloudflare 程序启动好友联机。
- 在 Windows x64 上使用带有 LICENSE 文件的 Node.js 26（发布包使用 26.15.1）。运行 `npm run package:lan` 或双击根目录的 **打包局域网.cmd**。脚本会从官方仓库获取固定版本的 cloudflared 和许可文件，核对程序的 SHA-256，在 `game/release` 生成包含两种模式的 ZIP 和校验文件。
- 在 `game` 运行 `npm test -- scripts/friends.test.mjs src/ui/lan-relay.test.ts` 测试邀请、审批、权限、撤销、重连及局域网服务。测试不会建立公网隧道。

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

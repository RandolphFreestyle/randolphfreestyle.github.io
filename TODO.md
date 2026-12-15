# TODO

网站待办事项。这个文件在仓库根目录，不会被发布到网站上（但仓库是公开的，GitHub 上能看到）。

## 食藏（pantry）

- [ ] 测试手机扫码连接功能，测试通过后补一张截图
- [ ] 补一张小票批量入库（核对商品与金额）的截图（功能已测试通过）
- [ ] 截图一律使用示例数据：不能出现真实小票、店名、局域网 IP、带访问码的 URL
- [ ] 确认「改进方向」两条是否真的打算做，不打算做的删掉
- [ ] 通读「技术设计」「安全措施」，每一条都要能在面试中讲清楚

## 王者荣耀（hok-analysis）

- [ ] 补充「分析结果」：至少 3 条具体发现，每条配一张图
- [ ] 确认「我的工作」三条是否准确，补上你实际改动/新增的功能
- [ ] 截图和数据中去掉游戏 ID、其他玩家昵称
- [ ] 决定 honor-of-kings-rankings 是否公开；公开前检查敏感信息，并保留上游署名和许可证（上游 README 写 MIT，仓库侧栏标 MulanPSL-2.0，二者不一致）

## 字体

- [ ] 联系京华老宋体作者，询问切片用作网页字体是否允许
- [ ] 作者同意后：用 cn-font-split 全量切片，放入 public/fonts/，与 i18n 一起配置
- [ ] 作者回复前的备选：思源宋体 / Noto Serif SC、TC（OFL）
- [ ] 授权通过后按 BRIEF_SITE_POLISH.md 的 T3.4 方案执行

## i18n（简中内容完成后再做）

- [ ] 默认 English（`/`），简中 `/zh-hans/`，繁中 `/zh-hant/`（OpenCC s2twp 自动转换）
- [ ] Header 右上角地球图标切换语言，停留在同一页面
- [ ] 英文翻译：Gemini API 起草 → 人工审阅后提交

## 其他

- [ ] About 页
- [x] 买域名 randolphfreestyle.com 并绑定 GitHub Pages（在账号 Settings → Pages 验证域名；Cloudflare DNS 先设 DNS only）
- [x] 改站点标题：src/consts.ts 里的 SITE_TITLE（已改为 Randolph Freestyle）
- [x] 绑好域名后改 astro.config.mjs 的 site 为 https://randolphfreestyle.com
- [x] GitHub 用户名改为 RandolphFreestyle（Settings → Account → Change username），改完要同时：
  - 把仓库 randolphthever1337-bit.github.io 重命名为 randolphfreestyle.github.io
  - 本地运行 git remote set-url origin https://github.com/RandolphFreestyle/randolphfreestyle.github.io.git
  - 旧的 xxx.github.io 地址不会自动跳转；绑了自定义域名后影响不大
  - 旧用户名会被释放，别人可以注册
  - 表格包裹插件只对 .md 生效，以后写 .mdx 文章要另外处理

## 英文版素材

食藏项目角色说明（原文，供英文版使用）：

> **Home Pantry — Visual Food Inventory Management System**
> Role: Product Owner & AI-Assisted Project Designer
> Tech Stack: HTML5, CSS3, JavaScript, PowerShell, JSON, HTTP
>
> Designed a local-first household food inventory management system to improve food visibility, track expiration dates, and simplify grocery management across devices.
> - Defined functional requirements and designed user workflows based on real-world household inventory challenges.
> - Directed the development of an interactive, shelf-based interface featuring product imagery, expiration indicators, and purchase information.
> - Specified requirements for cross-device inventory synchronization over a local network.
> - Identified maintenance issues and initiated the separation of inventory data from application updates.
> - Used generative AI to implement frontend and backend functionality, refine the interface, and conduct functional testing.

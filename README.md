# 陆零伍动效工坊 · 视觉参考库

> 把频道审美，变成 AI 看得懂的施工图。

这是「陆零伍动效工坊」的公开版视觉参考库：用静态网页展示自有风格与视觉积木，并把它们编译成可以直接交给 AI 的结构化提示词。

- 在线访问：<https://zwf6605.github.io/605-motion-reference-library/>
- 给 AI 直连的入口：<https://zwf6605.github.io/605-motion-reference-library/llms.txt>
- 给 AI 的在线总表：<https://zwf6605.github.io/605-motion-reference-library/INDEX.md>
- 结构化 JSON：<https://zwf6605.github.io/605-motion-reference-library/data/library.json>

## 当前公开内容

- **8 套自有风格**：Risograph 双色杂志、瑞士工业白板、克莱因 OS、卡通讲解 · 阳光漫威、酷炫科技 · 金属星轨、绯红金墨贺岁、纸面透视 · 松石朱砂刊、暗室琥珀刊
- **20 套口播与动效模板**：12 张原创可实时换肤的口播卡片版式（切换任意 605 风格即时换肤预览）+ 8 套动效工坊高级转场/3D 卡片模板，复制提示词自动带上当前风格规范
- **50 件视觉积木参考**：30 个 Remotion TSX 组件视觉参考 + 20 个可一键复制 SVG 代码的矢量参考（已补齐 `04 · Risograph` 与 `06 · 瑞士工业白板` 配套积木）
- **240 个实时播放的标准动效**：源自 [Motion Prompt](https://github.com/showheyohtaki/motion-prompt)（MIT © 2026 Shohei Ohtaki），涵盖动态图形、镜头转场、UI 与网页、图解图表、摄影与画风，点击即可复制英文标准名与精确参数
- **37 条可试听 CC0 音效**：涵盖马克笔、铅笔、翻页、揉纸、盖章、撕胶带、撕纸、拔笔帽 8 大类，全部来自 Freesound（CC0 1.0），逐条来源见 `assets/sfx/SOURCES.md`
- **提示词工坊**：支持三种模式
  1. 一张图 + 一句话 → 动效包装方案
  2. 参考图 → 风格包 JSON
  3. 主题/文案 → 动效分镜方案
- **效率与交互**：支持 `/` 快捷搜索、详情弹窗 `← / →` 翻页、动效暂停/重播、音效即点即听、收藏打包给 AI

## 怎么用

1. 打开在线画廊，逛风格库和视觉积木（也可按 `/` 搜索，点开卡片用 `← / →` 翻页）。
2. 点「♡ 收藏」挑选符合你账号气质的风格与积木，或对 SVG 积木直接点「复制 SVG 代码」。
3. 点顶部「复制收藏给 AI」，或进入「提示词工坊」填写主题/文案。
4. 把生成的提示词粘贴给具备联网、写作、代码或视频工具能力的 AI；也可直接把使用引导图发给带联网的 AI，让它读取 `/llms.txt`。
5. AI 会按风格色板、字体、材质、动效手感与避坑红线输出口播文案、分镜、组件结构或 Remotion 实施建议。

> 当前版本先把「参考库 + 提示词」跑通。本公开库只做动效与视觉素材。图片上传、视觉解析、动效编排与 Remotion 自动渲染属于下一阶段。

## 本地预览

无需安装依赖，直接双击 `index.html` 即可；也可以在本目录启动任意静态服务器：

```bash
npx serve .
```

## 目录结构

```text
605-motion-reference-library/
├── index.html          # 参考库与提示词工坊
├── app/
│   ├── app.js          # 筛选、收藏、弹窗、提示词生成
│   └── styles.css      # 页面样式
├── data/
│   ├── library.js      # 网页直接加载的自有风格与积木数据包
│   ├── library.json    # 结构化数据
│   ├── templates.js    # 12 张可换肤口播卡 + 8 套工坊模板
│   ├── motions.js      # 240 个实时动效目录（Motion Prompt MIT）
│   └── sfx.js          # 37 条试听音效索引（Freesound CC0）
├── vendor/
│   └── motion-prompt/  # MIT 许可实时动效引擎与 10 套动画包
├── assets/
│   ├── sfx/            # 37 条 CC0 纸笔动作 WAV 与 SOURCES.md
│   └── promo/          # 使用引导长图与分享卡
├── INDEX.md            # 给 AI 读取的在线总表
├── llms.txt            # 给 AI 直连的精简入口与规范
├── README.md
├── NOTICE.md
└── LICENSE             # 仓库开源协议（MIT）
```

## 公开版边界

公开版只收录陆零伍动效工坊自有风格、公开视觉预览与提示词，不包含：

- 个人项目数据、封面与文案
- 本地工程路径、项目索引与成片文件
- 工坊内部 TSX 源码
- 未确认授权的第三方风格、截图或素材

详见 [NOTICE.md](NOTICE.md)。

## 下一阶段路线

- **图片阶段**：参考图上传 → 视觉模型提取风格 DNA → 自动生成/匹配 StylePack → 选择积木 → 生成动效分镜
- **动效编排阶段**：主题/文案 → 动效分镜 → 素材匹配 → Remotion 动效工程 → 自动质检 → MP4

## 版权与授权说明

- 本公开仓库的自有网页应用、自有风格参数、原创口播卡片版式、提示词规范与公开 SVG 预览采用 [MIT License](LICENSE) 开源（可用于个人及团队的 AI 创作工作流）；工坊内部私有 Remotion TSX 源码不在本公开仓库范围内。
- 8 套工坊高级动效模板保留原始来源与许可署名（MotionHarness MIT、video-shotcraft Apache-2.0、xiaxia-motion-library），详见 `data/templates.js`。
- 实时动效动画与规格源自 [Motion Prompt](https://github.com/showheyohtaki/motion-prompt)，采用 **MIT License © 2026 Shohei Ohtaki**，授权全文见 [vendor/motion-prompt/LICENSE](vendor/motion-prompt/LICENSE)。
- 37 条纸笔与动作音效全部来自 Freesound，采用 **CC0 1.0 公共领域许可**（可商用免署名），逐条来源见 [assets/sfx/SOURCES.md](assets/sfx/SOURCES.md)。

## 宣传物料

- 使用指南长图（1440×1920）：`assets/promo/launch-poster.png`
- 朋友圈/社群分享卡（1440×1440）：`assets/promo/share-card.png`

GitHub Pages 直链：

- <https://zwf6605.github.io/605-motion-reference-library/assets/promo/launch-poster.png>
- <https://zwf6605.github.io/605-motion-reference-library/assets/promo/share-card.png>

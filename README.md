# When Hello Breaks

[Visit the interactive gallery](https://justavisitorr.github.io/when-hello-breaks/)

**短问候中的局部续写异常 · 2026-12-17**

当用户仅输入 `hello`，DeepSeek Flash 在温度 0 和 0.1 下共 60 次给出同一条回复。

```text
Hello! How can
 can I help you today?
```

在另一个预填实验中，把 `Hello! How can` 改为 `Hello!! How can`，两组 API 记录的输入长度都是 9 tokens，下一步首选却从换行切换为带前导空格的 ` I`。六轮实验记录了 3,307 次请求，覆盖当日两个 API 模型别名。

**[🏆 大肥鱼文学奖 · 26 件展品](AWARDS.md)**　·　**[📄 六轮报告 · PDF](docs/report.pdf)**　·　**[📊 实验数据](data/)**

[方法和数据字典](METHODS.md) · [跨步实验与距离估计](ROUND6.md)

这是独立、非官方的行为研究。文学奖对异常句子作幽默点评，对开发者与用户没有恶意。作品经过挑选，频率请以分组统计为准。

## 补上相同的字，预测就会一致吗？

固定回答开头 `Hello! How can`，比较用户只说 `hello` 和再加四个 ` hi` 时的下一步预测。两边都补上换行后，前 20 个候选已经覆盖约 99.99% 的概率，但 10 对预测的首选全部不同。再补上 ` can`，平均总变差距离（TV）下界从 0.9833 降到 0.0020。换成编号，差异会多保留几步。

![两条预填路径的平均 TV 下界及十个区组的观测值](docs/tv.svg)

纵轴为对数刻度。每个点对应一组独立的预填请求，横轴按追加文本排列。编号路径前三段下降在全部 10 个区组中都能区分，末段为 7 个。换行路径先降后小幅回升。组间距离同时包含用户消息的直接影响。

## 六轮结果

| 轮次 | 请求量 | 观测结果 |
| --- | ---: | --- |
| R1 初筛 | 400 | 同一组 125 条 hello 中，字母或汉字直连命中 20 条，扩展空格检查命中 62 条 |
| R2 思考 × 并发 | 320 | 完整回复中，开思考为 85/158，关闭为 133/151 |
| R3 两模型 × 40 种输入 | 400 | 严格匹配上述开头后，Flash 拼接 52/56，Pro 0/57 |
| R4 概率与干预 | 1,547 | T=1 的 30 条自由生成中，第五步 Top-20 平均覆盖 47.22%，带空格的 I 从未进入前 20 |
| R5 独立复测 | 240 | 五种问候的拼接命中为 Flash 104/200、Pro 0/40。两窗口均未再见隐藏指令式文本 |
| R6 配对续写 | 400 | 190 对有效观测。追加 `#1` 后，10 对首选全部相同，平均 TV 仍在 0.2657–0.2839 之间 |

拼接指标检查特定位置上的空格。它不等于总体错误率。各轮规则、前缀干预、重复采样和分母见 [METHODS.md](METHODS.md)。别名未绑定不可变权重版本。

## 离线查看与复算

在 GitHub 直接阅读 [文字版展馆](AWARDS.md)，或解压完整仓库，用浏览器打开 `docs/index.html` 体验分类、随机抽取和读者视图。展馆完全离线，右上角的报告在新标签页打开。请将 `report.pdf` 和 `index.html` 放在同一目录。

Node.js 22.12+，无需安装依赖。从仓库根目录运行以下命令。

```sh
node scripts/check-all.mjs
node scripts/build.mjs
node scripts/report.mjs
```

第一条复核六轮快照和 26 条展品，第二条重建网页版和 Markdown 版展馆，第三条生成可打印的报告 HTML 和 TV 曲线 SVG。导出 PDF 时选择 A4、100%、无页边距、打印背景、关闭浏览器页眉页脚。报告的说明文字和部分表格为人工撰写，仅对应本次快照。

## 重新采样

`test/round1.cmd` 至 `test/round6.cmd` 和对应的 .mjs 使用相对路径。默认模拟执行，模拟输出只验证流程。以下示例中的最后一行会向官方 API 发送真实请求并产生费用。

```sh
node test/round5.mjs --mock
node test/round5.mjs --offline
# Live only after creating .env from .env.example and setting API_KEY
node test/round5.mjs --live
```

按轮单独运行。R1–R6 真实请求预算分别为 400、320、400、至多 1,900、240、400 次对话，另有少量模型列表查询。R4 包含将同轮回复作为文本交回同一提供方作评价的实验。模拟数据位于 `mock/`，真实日志位于 `runs/`。离线复算使用已公开指标，原始日志只有重新采样后才会在本地出现。

**请勿上传 .env、runs、mock 或原始 API 日志。** 日志可能包含不可信指令、标记以及服务端元数据。请按纯文本阅读。公开快照不提供推理正文、认证信息、指纹、精确时间、账户标识和罕见指令原文。提交新数据前需重新人工审查。

## 补充分析

[异常位置之后的三步概率轨迹](FOLLOWUP.md) · 使用 R4 已有日志，未增加 API 采样。

## 关联材料

- [LINUX DO 原帖](https://linux.do/t/topic/3367479) 提供了问候案例和候选分布猜想。
- [DeepSeek 思考模式](https://api-docs.deepseek.com/guides/thinking_mode/) · [预填接口](https://api-docs.deepseek.com/guides/chat_prefix_completion/) · [API 参数](https://api-docs.deepseek.com/api/create-chat-completion/)
- [Self-generated prompt injections in compaction summaries](https://openai.com/safety-alignment/misalignment-reports/self-generated-prompt-injections-in-compaction-summaries/) 讨论另一种上下文中的自生成指令行为。

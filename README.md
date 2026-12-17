# When Hello Breaks

**短问候中的局部续写异常**　·　2026 年 12 月 17 日

只发一句 `hello`，模型会怎么打招呼？在关闭思考的 DeepSeek Flash 温度实验中，温度 0 和 0.1 各试了 30 次，60 条回复一字不差。

```text
Hello! How can
 can I help you today?
```

换行之后，它又说了一遍 `can`。我们把回答开头固定下来，只多加一个感叹号。两组输入长度都为 9 个 token，下一步最可能出现的词却变了。

| 预填开头 | 下一步首选 | 首选的平均概率 | 首选一致的次数 |
|---|---|---:|---:|
| `Hello! How can` | 换行 | 11.96% | 10/10 |
| `Hello!! How can` | 带前导空格的 ` I` | 99.998% | 10/10 |

**[🏆 大肥鱼文学奖 · 在线展馆](https://justavisitorr.github.io/when-hello-breaks/)**　·　[26 件展品文字版](AWARDS.md)　·　[七页研究报告](docs/report.pdf)　·　[方法与数据字典](METHODS.md)

[Hugging Face 数据集](https://huggingface.co/datasets/Justavisitorr/when-hello-breaks)　·　[Hugging Face Space](https://huggingface.co/spaces/Justavisitorr/when-hello-breaks)　·　[仓库内的脱敏数据](data/)

六轮实验记录了 3,307 次 API 响应。研究独立开展，观察对象是采样当天的两个服务别名 `deepseek-flash` 和 `deepseek-v4-pro`，无法据此确定底层权重或故障原因。展馆按趣味性选样，幽默只针对句子。判断频率请看分组统计。

## 补上相同的字，预测就会一致吗？

把回答固定在 `Hello! How can`，一组用户只说 `hello`，另一组在后面多说四次 ` hi`。两组都补上换行后，各自排名前 20 的候选词已覆盖约 99.99% 的概率，10 对请求的首选词却全部不同。

再补上 ` can`，两组预测的平均总变差距离（total variation distance，TV）下界从 **0.9833 降到 0.0020**。换成编号，差异会多保留几步。

![编号和换行两条预填路径的平均 TV 下界与区组观测](docs/tv.svg)

纵轴为对数刻度。大点是同一前缀下 10 对请求的平均下界，小点是单个区组的下界。每一列都重新发出请求。两组用户消息始终不同，组间差异也包含这一因素的直接影响。

## 六轮观察

| 轮次 | 请求数 | 主要结果 |
|---|---:|---|
| R1 初筛 | 400 | 同一组 125 条 `hello` 中，字母或汉字直连命中 20 条，扩展空格检查命中 62 条 |
| R2 思考与并发 | 320 | 完整回复中，开启思考命中 85/158，关闭思考命中 133/151 |
| R3 两模型与 40 种输入 | 400 | 限定生成了上述开头的回复，Flash 拼接命中 52/56，Pro 为 0/57 |
| R4 概率与干预 | 1,547 | 温度 1 自由生成的 30 条回复中，第五步前 20 项平均覆盖 47.22%，` I` 从未上榜 |
| R5 独立复测 | 240 | 五种问候合计，Flash 拼接命中 104/200，Pro 为 0/40。两窗口均未再见隐藏指令式文本 |
| R6 配对续写 | 400 | 190 对有效观测。追加 `#1` 后，10 对首选全部相同，平均 TV 仍在 0.2657–0.2839 之间 |

拼接指标只检查特定位置有没有普通空格，不能代表总体错误率。各轮分母、三步概率轨迹、配对设计与距离界见[方法与数据字典](METHODS.md)。

## 社区的白盒实验看到了什么？

[karminski-牙医](https://x.com/karminski3/status/2132969100859314280) 记录了 `How can` 后的异常，并报告了加长系统提示词的对照。我们没有检验通用的提示词长度阈值。

在开源权重 DeepSeek-V4.1-Flash-1214 上，[feiyue297 的路由追踪](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/discussions/26)发现，固定问候前缀中 ` can` 所在位置的第 20 层 180 号专家（L20/E180）输出异常大。单独屏蔽它后，首选仍为 `<`。[pedh 的后续实验](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/discussions/27#6b23c336b2c35000dc9a3812)还通过替换早期隐藏状态改变了同一前缀的下一步首选。

这些白盒实验给出了可检验的机制线索。本文六轮 API 请求没有读取内部状态，无法判定线上服务是否沿用相同路径。外部实验不计入 3,307 次响应。

## 离线阅读和复算

解压仓库，直接用浏览器打开 `docs/index.html`。展馆和相邻的 `report.pdf` 可以离线阅读。使用 Node.js 22.12 或更高版本，在仓库根目录运行以下命令，无需安装依赖。

```sh
node scripts/check-all.mjs
node scripts/build.mjs
node scripts/report.mjs
```

第一条复核六轮数据、展品和本地链接。后两条分别重建展馆（HTML 与 Markdown）和报告（HTML 与 SVG）。报告中的说明文字和部分表格是为本次快照撰写的。导出 PDF 时选 A4、100%、无页边距、打印背景，关闭浏览器页眉页脚。

## 重新采样

`test/round1.mjs` 至 `test/round6.mjs` 默认模拟执行，Windows 也可使用同名 `.cmd` 文件。模拟结果写入 `mock/`。例如，第五轮可用 `node test/round5.mjs --mock` 试跑。`--offline` 只审查本机 `runs/` 下已有的前四轮原始日志，首次解压时会显示 `n: 0`。复算发布数据请用上面的 `check-all.mjs`。

**真实请求会产生费用。** 仅在需要重新采样时，按 `.env.example` 创建根目录 `.env` 并设置 `API_KEY`，再给对应脚本传入 `--live`。R1–R6 的对话请求预算依次为 400、320、400、至多 1,900、240、400，另有少量模型列表查询。R4 会将同轮的部分回复交回同一提供方评价。

R6 中断时，先用 `node test/round6.mjs --check RUN_NAME` 检查进度，将 `RUN_NAME` 换成 `runs/` 下实际目录名。`--rebuild RUN_NAME` 只重建本地汇总，`--resume RUN_NAME` 会继续付费采样。请勿并行续跑同一个目录。

**不要提交密钥、`runs/`、`mock/` 或原始 API 日志。** 日志可能包含不可信指令与服务端元数据，请按纯文本处理。`scripts/export.mjs` 和 `scripts/round6.mjs --export` 专用于原快照，会写入 `data/`。新实验请单独分析并人工审查。

## 来源与许可

- [LINUX DO 社区案例](https://linux.do/t/topic/3367479) 提供了问候案例与候选分布猜想。
- DeepSeek 官方文档涵盖[思考模式](https://api-docs.deepseek.com/guides/thinking_mode/)、[预填接口](https://api-docs.deepseek.com/guides/chat_prefix_completion/)和[采样参数](https://api-docs.deepseek.com/api/create-chat-completion/)。
- [OpenAI 关于压缩摘要中自生成指令的报告](https://openai.com/safety-alignment/misalignment-reports/self-generated-prompt-injections-in-compaction-summaries/)讨论另一种上下文中的现象，两者机制是否相同尚无证据。

代码采用 [MIT](LICENSE)。原创实验数据、图表及文档采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)。引用材料、模型输出中涉及第三方权利的内容及其他第三方材料不在上述授权范围内。建议署名为 [Justavisitorr, *When Hello Breaks* (2026)](https://github.com/Justavisitorr/when-hello-breaks)，再利用时请注明改动。

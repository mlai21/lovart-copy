# 项目需求文档

本文档用于沉淀项目需求文档、功能规格和已确认的产品决策。

## 已确认需求

### /protected 页面

参考图：`/docs/images/protected.png`

`/protected` 页面需要按照参考图设计，作为用户进入生图/设计工作流的入口。

已确认功能：

- 页面提供提示词输入框，用户可以输入生图需求的提示词。
- 输入框内提供 `+` 号按钮，点击后可以上传图片。
- 输入框内提供发送按钮，点击后跳转到项目页面：`/canvas?projectId={projectId}`。
- 输入框下方展示“最近项目”区域。
- “最近项目”区域需要提供查看全部项目的入口，点击后进入 `/projects` 页面查看全部项目。

### /projects 页面

参考图：`/docs/images/projects.png`

`/projects` 页面需要按照参考图设计，用于集中查看用户的所有项目。

已确认功能：

- 页面需要加载并展示所有项目卡片。
- 点击项目卡片后，进入对应项目的画布页面：`/canvas?projectId={projectId}`。

### /canvas 页面

页面路径：`/canvas?projectId={projectId}`

参考图：

- 空状态：`/docs/images/canvas-empty.png`
- Nano Banana 模型配置弹框：`/docs/images/canvas-nanobanana-config.png`
- GPT Image2 模型配置弹框：`/docs/images/canvas-gptimage2-config.png`

`/canvas` 页面是项目画布和生图对话的工作区。

已确认功能：

- 页面左侧区域是画布区域，需要使用 `@xyflow/react` 实现。
- 进入页面的空状态需要按照 `/docs/images/canvas-empty.png` 设计。
- 页面右侧区域是生成对话面板。
- 生成对话面板支持拖动调整宽度，最小宽度为 `320px`，最大宽度为 `620px`。
- 生成对话面板中需要支持选择生图模型，并展示当前模型及配置摘要文案。
- 点击配置按钮后，需要展示对应模型的配置弹框卡片。
- 配置项变更后，需要同步改变生成对话面板中的配置摘要文案。
- GPT Image2 和 Nano Banana 的 icon 分别使用 `@lobehub/icons` 中的 `OpenAI` 和 `NanoBanana` 图标。

Nano Banana 模型配置：

- 配置弹框样式参考 `/docs/images/canvas-nanobanana-config.png`。
- 模型配置 UI 按现有 API 文档收敛，只展示 API 支持的参数。
- 配置项包含分辨率、画面比例和输出格式。
- 分辨率选项包括 `1K`、`2K`、`4K`。
- 画面比例选项包括 `auto`、`8:1`、`4:1`、`21:9`、`16:9`、`3:2`、`4:3`、`5:4`、`1:1`、`4:5`、`3:4`、`2:3`、`9:16`、`1:4`、`1:8`。
- 输出格式选项包括 `jpg`、`png`。
- Nano Banana 支持参考图输入，对应 API 参数为 `image_input`，最多 `14` 张，支持 `image/jpeg`、`image/png`、`image/webp`，单张最大 `30MB`。

GPT Image2 模型配置：

- 配置弹框样式参考 `/docs/images/canvas-gptimage2-config.png`。
- 模型配置 UI 按现有 API 文档收敛，只展示 API 支持的参数。
- 配置项包含分辨率和画面比例。
- 分辨率选项包括 `1K`、`2K`、`4K`。
- 画面比例选项包括 `auto`、`1:1`、`3:2`、`2:3`、`4:3`、`3:4`、`5:4`、`4:5`、`16:9`、`9:16`、`2:1`、`1:2`、`3:1`、`1:3`、`21:9`、`9:21`。
- 当没有参考图时，GPT Image2 使用 `gpt-image-2-text-to-image`；当存在参考图时，使用 `gpt-image-2-image-to-image`，对应 API 参数为 `input_urls`，最多 `16` 张。
- GPT Image2 现有 API 文档没有质量、宽高输入和生成图片数量参数，第一版 UI 不展示这些配置。
- GPT Image2 API 约束：`1:1` 不能生成 `4K`；`auto` 或未指定画面比例时只能使用 `1K`，否则任务会创建失败。

生成额度/消耗：

- 当前版本不做积分、额度或消耗系统。
- 参考图中的计数/额度区域先作为占位 UI，不接入真实计费或扣量逻辑。

### 第一版实现规则

项目创建与跳转：

- `projectId` 由后端创建项目时生成，使用 Supabase `projects.id` 的 UUID。
- `/protected` 输入提示词后点击发送，会先创建项目，再上传已选择的参考图，最后跳转到 `/canvas?projectId={projectId}`。
- `/projects` 页面“新建项目”卡片第一版点击后创建一个空项目，并进入对应 `/canvas?projectId={projectId}`。
- 项目标题第一版根据初始提示词截取生成；没有提示词时使用 `Untitled`。

图片上传：

- 参考图第一版使用 Supabase Storage 的 `project-assets` bucket。
- Storage 路径按 `{userId}/{projectId}/{fileId}-{fileName}` 组织。
- bucket 允许公开读取，以便生图服务可以通过 URL 获取参考图；上传、列举、删除通过 RLS 限制为用户自己的目录和项目。
- 前端上传前展示本地预览；提交后先上传 Storage，再写入 `project_assets` 表。
- 第一版支持 `image/jpeg`、`image/png`、`image/webp`，单张最大 `30MB`。
- 第一版 GPT Image2 最多 `16` 张参考图，Nano Banana 最多 `14` 张参考图。

模型默认值和配置保留：

- `/canvas` 第一版默认模型为 `GPT Image2`。
- GPT Image2 默认配置为 `1K`、`1:1`。
- Nano Banana 默认配置为 `1K`、`1:1`、`jpg`。
- 切换模型时保留每个模型各自的配置状态。
- GPT Image2 的非法组合会在 UI 和接口层自动规避：`auto` 画面比例只允许 `1K`；`1:1` 不允许 `4K`。

生成任务：

- 第一版生成接口为 `/api/generations`，由服务端读取 `KIE_API_KEY` 或 `KIE_AI_API_KEY` 调用 Kie API，前端不接触密钥。
- 生成任务写入 `generation_jobs` 表，记录项目、用户、模型、提示词、请求参数、供应商响应、任务状态和供应商任务 ID。
- GPT Image2 没有参考图时使用 `gpt-image-2-text-to-image`；有参考图时使用 `gpt-image-2-image-to-image`。
- Nano Banana 使用 `nano-banana-2`，参考图 URL 对应 `image_input`。
- 画布第一版在任务提交后创建一个任务节点；节点和连线保存在 `projects.canvas_nodes` 与 `projects.canvas_edges`。
- 第一版暂不实现生成结果轮询、回调消费和结果图片自动写入画布。

## 待确认问题

- `/projects` 页面项目卡片的排序规则、筛选/视图切换能力待确认。
- `/canvas` 页面生成结果轮询、回调消费、结果图片节点样式和失败重试策略待确认。

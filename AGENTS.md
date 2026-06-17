# AGENTS.md

## 项目背景

这是一个基于 Next.js + Supabase 的项目。

后续开发需要优先遵循当前项目已有的技术栈、目录结构和代码风格。新增功能、组件、工具函数和配置时，应先查看现有实现方式，再选择与项目一致的方案。

## 项目文档目录约定

相关项目文档统一放在 `/docs/` 目录下。

- `/docs/prd.md`：存放项目需求文档、功能规格、已确认的产品决策。
- `/docs/images/`：存放截图、界面参考图、流程图等图片资料。
- `/docs/api/`：存放 API 文档、接口约定、第三方服务对接说明。

## API 文档索引

生图模型相关文档已经放在 `/docs/api/` 目录下。实现或调整生图能力前，需要优先查看对应文档：

- `/docs/api/nano-banana.md`：Nano Banana 2 生图模型 API 文档。
- `/docs/api/gpt-image2-text2img.md`：GPT Image2 文生图 API 文档。
- `/docs/api/gpt-image2-img2img.md`：GPT Image2 图生图 API 文档。

## 需求沉淀规则

当用户和 Codex 讨论功能实现、产品需求、业务规则或交互细节时，如果某些需求已经明确，需要及时整理并写入 `/docs/prd.md`。

写入 PRD 前，必须基于已经确认的信息，不要把未经确认的猜测当成最终需求。

如果需求还不完整，可以先记录为“待确认问题”或“开放问题”。

## Supabase 操作规则

执行和 Supabase 相关的任务时，尽可能优先使用 Supabase MCP 完成操作，包括但不限于：

- 数据库表结构查看
- SQL 查询
- RLS 策略检查和创建
- Storage Bucket 的查看和创建

## 安全和配置约定

不要把 Supabase service role key、数据库密码、访问令牌等敏感信息写入前端代码或提交到仓库。

前端只能使用 `NEXT_PUBLIC_` 开头的公开环境变量。

涉及用户数据访问时，需要优先考虑 RLS 策略和最小权限原则。

## 编辑方式

如果 `AGENTS.md` 已存在，需要在保留原有有效内容的基础上合并更新，不要无意义覆盖。


var e=`---
title: 工具接入的 N×M 集成问题与 MCP 协议
date: 2026-09-03
category: ai-basics
summary: 每个应用为每个工具各写一份适配代码，总量为 N×M；模型上下文协议用标准化的 server 把这份工作量压成 N+M。
tags: [ai-agent, tool-use, mcp]
keywords: [MCP, N×M 集成, JSON-RPC, host-client-server, 动态发现]
draft: false
---

同一个 \`search_course\` 函数通常要在课程助教 CLI、Web 答疑与自动批改流水线中各实现一次，随之产生三份适配代码与三份 schema。参数名一旦调整，遗漏的副本会静默偏离。这类重复投入源于缺少统一的工具接入协议，即 N×M 集成问题。模型上下文协议（Model Context Protocol，MCP）通过标准化的 server 把适配总量压到 N+M。

## 集成成本的来源

N 个应用与 M 个工具之间，若没有共享标准，每个应用都要为每个工具编写适配，总量为 N×M。引入标准协议后，每个应用实现一次客户端（N 份），每个工具实现一次服务端（M 份），总量变为 N+M。以三个应用与三个工具为例：

| 形态 | 实现量 | 修改 \`calculate_score\` 的 schema 时需要改动 |
|---|---|---|
| 无标准，直接 import | 各写一份调用代码，3×3=9 处 | 三个应用及其各自的工具文档 |
| 采用 MCP | 一个 server 加三次标准客户端适配 | 仅修改 server，应用下次启动时自动发现 |

收益不止于代码行数。schema、描述、参数校验与实现集中在同一个 server 中，消除了「描述与代码不一致」这类漂移；客户端先列出工具再发起调用，server 增加新工具时 host 无需发布新版本。官方仓库已提供文件系统、数据库、网页检索等现成 server，外部资料接入不必从零实现。高风险的代码执行工具封装为独立 server 后，隔离边界也更清晰，但权限仍须由 host 侧把关。

## host、client 与 server

MCP 由 Anthropic 于 2024 年 11 月开源，基于 JSON-RPC 2.0，规定 AI 应用与工具、数据源之间的发现、调用与上下文交换方式。它常被类比为 AI 世界的 USB-C：接口标准化之后，应用不必关心对端使用何种语言、运行在哪台机器。

三层参与者职责明确。**host** 是 AI 应用本身，例如 Claude Desktop、VS Code 或课程助教 CLI，负责协调模型与工具。**client** 是 host 内部与单个 server 保持连接的组件，host 接入几个 server 就有几个 client，二者一一对应。**server** 是提供上下文与能力的程序，可以运行在本地或远程。

\`\`\`
┌────────────────── Host（应用进程）───────────────────┐
│  课程助教 CLI / Web 答疑 / 批改流水线                   │
│                                                     │
│   ┌───────────────┐   function calling              │
│   │     LLM       │◄──── 工具 schema 拼进 tools 参数    │
│   └───────┬───────┘                                  │
│           │ 输出 tool_calls（只声明，不执行）            │
│   ┌───────▼───────┐                                  │
│   │  MCP Client   │─── 一对一连接 ─────┐              │
│   └───────────────┘                    │              │
└────────────────────────────────────────┼──────────────┘
                                         ▼
              ┌──────────────────────────────────────┐
              │ MCP Server（本地 stdio / 远程 HTTP）    │
              │  tools/list → tools/call              │
              └──────────────────┬───────────────────┘
                                 ▼
                    资料库 / 评分服务 / 沙箱
\`\`\`

本地 server 使用 stdio 传输，client 将其作为子进程启动，消息经标准输入输出传递；远程 server 使用 Streamable HTTP，鉴权推荐 OAuth。两种传输共享同一套 JSON-RPC 消息格式。2025 年起，OpenAI、Google 等厂商陆续宣布支持；2025 年 3 月的协议修订以 Streamable HTTP 取代了早期的 HTTP 加 SSE 方案。生态扩张较快，代价是版本差异：接入 server 之前，应先确认其声明的协议版本。

## 三类原语与触发方

server 通过三种原语对外提供能力，区别在于发起方：

| 原语 | 触发方 | 用途 | 方法 |
|---|---|---|---|
| tools | 模型自主决定 | 执行动作：查询、计算、写入 | \`tools/list\` → \`tools/call\` |
| resources | 应用按需读取 | 提供上下文数据：文件、库表、API 响应 | \`resources/list\` → \`resources/read\` |
| prompts | 用户手动选用 | 可复用交互模板：system prompt、few-shot 示例 | \`prompts/list\` → \`prompts/get\` |

需要区分的是，MCP 替换的是 host 代码中「工具从何而来、由谁执行」这一段，从本地 \`import\` 变为向 server 请求。模型看到的工具名、描述与参数 schema 并未改变，变化的只是来源与执行位置。function calling 规定模型如何声明一次调用，MCP 规定应用如何获得并执行工具，二者不在同一层面。另一个容易混淆的协议是 A2A，它解决 Agent 之间的协作，与 MCP 分层共存而非竞争。

## 一次完整调用

协议帧本身就是 JSON-RPC 消息。client 先列出工具以发现能力，再发起调用：

\`\`\`json
{"jsonrpc": "2.0", "id": 1, "method": "tools/list"}
{"jsonrpc": "2.0", "id": 1, "result": {"tools": [{"name": "search_course", "description": "...", "inputSchema": {"type": "object", "properties": {"module_id": {"type": "string"}}}}]}}
{"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "search_course", "arguments": {"module_id": "31024"}}}
{"jsonrpc": "2.0", "id": 2, "result": {"content": [{"type": "text", "text": "Tool Use and Protocols: ..."}]}}
\`\`\`

其中 \`inputSchema\` 就是此前手写的 JSON schema，现在由 server 声明并经网络传输，不再硬编码在应用内。这些帧可由官方 SDK 生成：

\`\`\`python
# ta_mcp_server.py —— 课程助教工具的 MCP server（pip install "mcp"）
from mcp.server.fastmcp import FastMCP

COURSE_DB = {
    "31021": "Agent 的定义与组成：模型、循环、工具、记忆",
    "31024": "Tool Use and Protocols：function calling、MCP 与权限边界",
}

mcp = FastMCP("ta-server")


@mcp.tool()
def search_course(module_id: str) -> str:
    """按模块 ID 返回课程模块的标题与一句话简介（只读）。"""
    return COURSE_DB.get(module_id, "未收录该模块")


if __name__ == "__main__":
    mcp.run()   # 默认 stdio 传输：从 stdin 读请求、往 stdout 写响应
\`\`\`

客户端将 server 作为子进程启动，先 \`list_tools\` 再 \`call_tool\`：

\`\`\`python
# mcp_call.py —— MCP 客户端：发现工具并调用
import asyncio

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def main():
    params = StdioServerParameters(command="python3", args=["ta_mcp_server.py"])
    async with stdio_client(params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            tools = await session.list_tools()
            print("server 暴露 %d 个工具:" % len(tools.tools))
            for item in tools.tools:
                print("  - %s:%s" % (item.name, item.description.splitlines()[0]))
            result = await session.call_tool("search_course", {"module_id": "31024"})
            print("search_course('31024') ->", result.content[0].text)


if __name__ == "__main__":
    asyncio.run(main())
\`\`\`

\`mcp_call.py\` 是 host 进程，其内部创建的 \`ClientSession\` 是 client，\`ta_mcp_server.py\` 是被启动的 server，三层角色一一对应。运行时先看到 server 报告的工具清单，再看到两次真实返回。接入自有循环仅需增加一步：把 \`list_tools()\` 获得的 schema 转换为 \`tools\` 参数发送给模型，模型声明调用后由 host 路由到对应 server 并回填结果。工具的获取方式改变了，但「回填内容按不可信处理」的纪律不变。实践上宜先用官方示例 server 跑通列表与调用，再接入自研 server，避免协议层与业务层问题混在一起排查。

## 信任边界与适用条件

规范开篇即指出，协议引入了任意数据访问与代码执行路径，安全与信任须由实现者负责。server 声明哪些工具、以谁的凭据执行，host 必须自行把关。工具返回仍然不可信：MCP 只更换传输通道，不改变结果来自外部世界这一事实，检索片段中夹带的伪指令经回填后同样可能构成间接注入。

本地与远程属于不同信任等级。stdio server 与 host 同机同权限，相当于把工具代码移入宿主进程，沙箱更不能省略。远程 server 需要 TLS、最小 scope 的 OAuth 与出网白名单，应按第三方 API 对待。排错时可关注若干典型症状：客户端报告连接关闭，多为 server 路径错误或 import 失败后进程直接退出，应在终端手动运行以查看报错；\`tools/list\` 返回空，检查 \`@mcp.tool()\` 装饰器与函数是否位于模块顶层；\`tools/call\` 抛出参数校验错误，打印 \`inputSchema\` 核对字段名与类型；server 无响应时，不要在交互终端中手动运行 stdio server，应由 client 启动。此外，server 的工具描述同样是供模型阅读的文本，其写法与应用内定义的工具无异，含糊的描述同样会导致模型选错工具。

是否采用 MCP 取决于复用与演进需求：复用方有两个以上、工具 schema 仍会变化，或者工具需要独立部署与独立权限边界时，收益超过成本；单应用、单进程、只有三五个函数时，直接 import 更为简单。

## 要点

- MCP 把工具接入的适配总量从 N×M 降到 N+M，主要收益是 schema 与实现同源。
- host 协调模型，client 与单个 server 一一连接，server 提供能力。
- tools、resources、prompts 的区别在于由模型、应用还是用户触发。
- 协议只规定传输与调用，不解决信任与权限。
`;export{e as default};
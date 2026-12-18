var e=`---
title: The N×M integration problem and the MCP protocol
date: 2026-09-03
category: ai-basics
summary: When every application adapts every tool, the integration cost is N×M; the Model Context Protocol turns it into N clients plus M servers behind one standard interface.
tags: [ai-agent, tool-use, mcp]
keywords: [MCP, N×M integration, JSON-RPC, host-client-server, dynamic discovery]
draft: false
---

The same \`search_course\` function is typically implemented once in the CLI tutor, once in the web Q&A page, and once in the grading pipeline, producing three adapters and three schemas. When a parameter is renamed, a forgotten copy drifts silently. This duplication follows from the absence of a shared integration standard, and it is known as the N×M integration problem. The Model Context Protocol (MCP) reduces the adapter count to N+M by standardising servers.

## Where the integration cost comes from

With N applications and M tools and no shared standard, each application needs an adapter for each tool, giving N×M adapters. Under a standard protocol, each application implements one client (N of them) and each tool implements one server (M of them), for a total of N+M. Consider three applications and three tools:

| Approach | Work required | Touching the schema of \`calculate_score\` |
|---|---|---|
| No standard, direct import | a copy of the calling code in each application, 3×3=9 places | three applications plus their own tool documentation |
| MCP | one server plus three standard client integrations | only the server, with applications discovering the change on next start |

The gain goes beyond line count. Schema, description, validation, and implementation live in one server, removing description drift by construction. Clients list tools before calling, so a server can add a tool without a host release. Wrapping a high-risk code-execution tool in its own server also clarifies the isolation boundary, though permission remains the host's responsibility.

## host, client, and server

MCP was open-sourced by Anthropic in November 2024. It runs on JSON-RPC 2.0 and defines how AI applications discover and invoke tools and data sources and exchange context with them. It is often compared to USB-C for AI: once the interface is standard, the application no longer cares which language the other side is written in or which machine hosts it.

Three roles have distinct responsibilities. The **host** is the AI application itself — Claude Desktop, VS Code, or the CLI tutor — and coordinates the model and the tools. The **client** is a component inside the host that maintains a connection to one server; a host connected to several servers has several clients, one per server. The **server** is the program that supplies context and capability, whether local or remote.

\`\`\`
┌────────────────── Host (application process) ─────────────┐
│  CLI tutor / web Q&A / grading pipeline                   │
│                                                     │
│   ┌───────────────┐   function calling              │
│   │     LLM       │◄──── tool schemas into \`tools\`     │
│   └───────┬───────┘                                  │
│           │ emits tool_calls (declares, never runs)     │
│   ┌───────▼───────┐                                  │
│   │  MCP Client   │─── one-to-one connection ────┐    │
│   └───────────────┘                    │              │
└────────────────────────────────────────┼──────────────┘
                                         ▼
              ┌──────────────────────────────────────┐
              │ MCP Server (local stdio / remote HTTP)│
              │  tools/list → tools/call              │
              └──────────────────┬───────────────────┘
                                 ▼
                     course db / scoring / sandbox
\`\`\`

A local server uses the stdio transport: the client spawns it as a subprocess and messages travel over standard input and output. A remote server uses Streamable HTTP, with OAuth recommended for authentication. Both share one JSON-RPC message format. Support from OpenAI, Google, and other vendors arrived during 2025, and the March 2025 specification revision replaced HTTP plus SSE with Streamable HTTP. Ecosystem growth carries a cost in version differences: before connecting a server, confirm which protocol version it declares.

## Three primitives and their triggers

A server exposes capability through three primitives, distinguished by who initiates the interaction:

| Primitive | Triggered by | Purpose | Methods |
|---|---|---|---|
| tools | the model, autonomously | perform actions: query, compute, write | \`tools/list\` → \`tools/call\` |
| resources | the application, on demand | supply context: files, tables, API responses | \`resources/list\` → \`resources/read\` |
| prompts | the user, explicitly | reusable interaction templates: system prompts, few-shot examples | \`prompts/list\` → \`prompts/get\` |

MCP replaces the part of host code that answers where tools come from and who executes them, changing a local \`import\` into a request to a server. The tool name, description, and input schema the model sees are unchanged; only the source and execution site move. Function calling governs how the model declares a call, while MCP governs how the application obtains and executes tools. A2A handles agent-to-agent collaboration and composes with MCP rather than competing with it.

## One call, start to finish

The wire messages are JSON-RPC frames. The client first lists tools to discover capability, then calls one:

\`\`\`json
{"jsonrpc": "2.0", "id": 1, "method": "tools/list"}
{"jsonrpc": "2.0", "id": 1, "result": {"tools": [{"name": "search_course", "description": "...", "inputSchema": {"type": "object", "properties": {"module_id": {"type": "string"}}}}]}}
{"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "search_course", "arguments": {"module_id": "31024"}}}
{"jsonrpc": "2.0", "id": 2, "result": {"content": [{"type": "text", "text": "Tool Use and Protocols: ..."}]}}
\`\`\`

The \`inputSchema\` field is the JSON schema that used to be hand-written; the server now declares it and sends it over the wire instead of the application hardcoding it. The official SDK generates these frames:

\`\`\`python
# ta_mcp_server.py -- MCP server exposing tutor tools (pip install "mcp")
from mcp.server.fastmcp import FastMCP

COURSE_DB = {
    "31021": "What an agent is: model, loop, tools, memory",
    "31024": "Tool Use and Protocols: function calling, MCP, permission boundaries",
}

mcp = FastMCP("ta-server")


@mcp.tool()
def search_course(module_id: str) -> str:
    """Return the title and one-line summary of a course module (read-only)."""
    return COURSE_DB.get(module_id, "module not found")


if __name__ == "__main__":
    mcp.run()   # stdio by default: read requests on stdin, write replies on stdout
\`\`\`

On the client side, the server is spawned as a subprocess, then \`list_tools\` and \`call_tool\` are invoked:

\`\`\`python
# mcp_call.py -- MCP client: discover tools, then invoke one
import asyncio

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def main():
    params = StdioServerParameters(command="python3", args=["ta_mcp_server.py"])
    async with stdio_client(params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            tools = await session.list_tools()
            print("server exposes %d tools:" % len(tools.tools))
            for item in tools.tools:
                print("  - %s: %s" % (item.name, item.description.splitlines()[0]))
            result = await session.call_tool("search_course", {"module_id": "31024"})
            print("search_course('31024') ->", result.content[0].text)


if __name__ == "__main__":
    asyncio.run(main())
\`\`\`

\`mcp_call.py\` is the host process, the \`ClientSession\` it creates is the client, and \`ta_mcp_server.py\` is the server it spawns, so the three roles map one to one. Running it prints the tool list reported by the server, followed by two real replies. Hooking this into an existing agent loop takes one extra step: convert the schemas obtained from \`list_tools()\` into the \`tools\` parameter, send them to the model, and when the model declares a call, route it to the matching server and return the result. The way tools are obtained changes; the rule that returned content is untrusted does not.

## Trust boundaries and applicability

The specification states at the outset that the protocol introduces arbitrary data access and code-execution paths, and that security and trust are the implementer's responsibility. Which tools a server declares and whose credentials it executes under remain decisions the host must make. Tool results remain untrusted: MCP changes the transport, not the fact that results come from the outside world, so instructions smuggled into a retrieved passage can still produce indirect injection after they return through MCP.

Local and remote servers represent different trust levels. A stdio server shares the host's machine and permissions, which effectively moves the tool's code into the host process, making sandboxing more important rather than less. A remote server needs TLS, OAuth with minimal scopes, and an egress allowlist, and should be treated like any third-party API. Several failure modes recur. A client reporting a closed connection usually means a wrong server path or a failed import that exited the process; run the server manually in a terminal to see the traceback. An empty \`tools/list\` points to the \`@mcp.tool()\` decorator or the function not being at module top level. A validation error from \`tools/call\` calls for printing the \`inputSchema\` and checking field names and types. For a server that does not respond, let the client spawn it rather than running it in an interactive terminal. Tool descriptions are text the model reads too and deserve the same care as tools defined inside the application.

Whether MCP is worth adopting depends on reuse and evolution. When two or more consumers will reuse the tools, when the schema is still changing, or when tools need independent deployment and an independent permission boundary, the benefit exceeds the cost. For a single application, a single process, and a handful of functions, a direct import is simpler.
`;export{e as default};
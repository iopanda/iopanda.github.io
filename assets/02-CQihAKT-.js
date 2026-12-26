var e=`---
title: 代码 Agent 的闭环架构与护栏
date: 2026-09-03
category: ai-basics
summary: 以代码检索、沙箱执行与测试反馈构成的闭环为主线，分析代码 Agent 的交付物、真实产品权限设计与风险护栏。
tags: [ai-agent]
keywords: [代码 Agent, 沙箱执行, 测试反馈闭环, 代码检索, diff 审阅]
draft: false
---

代码 Agent 与生成代码工具的区别集中在交付物。生成工具返回文本，使用者负责复制、编译与验证；代码 Agent 在仓库上下文中执行定位、修改、验证的循环，交付经过测试证明可用的仓库改动。这些改动以文件写入和进程执行的形式落在磁盘上，因而带有副作用，也需要更严格的护栏。

本节围绕代码检索、沙箱执行与测试反馈三个部件，说明闭环架构、Claude Code 与 Copilot 两类产品的权限与沙箱设计，以及执行即高权限带来的风险。核心结论是：测试为代码 Agent 提供了客观的验证依据，而其自主度必须由沙箱、权限模式与人工审阅共同支撑。

## 交付物与工具边界

代码 Agent（code agent）在仓库上下文中反复执行「定位→修改→验证→再定位」循环，把一次改动从生成推进到被测试证明可用。它与相邻工具的边界，可以由产出以及搬运、验证责任来划分。

| 工具 | 产出 | 谁搬运、谁验证 |
|---|---|---|
| 代码补全 | 光标处的几行代码 | 人 |
| 聊天生成代码 | 一段代码文本 | 人复制、人编译 |
| CI 或测试机器人 | 检查报告 | 人修改代码 |
| 代码 Agent | 仓库状态的可验证改动 | Agent 自行闭环，人审阅 diff |

表格最后一行给出了关键差别。文本错误可以撤回，副作用错误可能已经污染仓库，甚至触发外部操作。代码 Agent 的每一步都可以记录与重放，因此它也是四种形态中最容易进行客观评测的一类：测试结果提供确定性反馈，轨迹与回归评测（3.10.2.7）可以直接使用这些记录。

一次性生成在代码任务中经常失败，原因有三类。生成结果可能包含虚构的结构或 API，因为文本没有经过编译；在大仓库中修改位置可能错误，缺少检索就难以确定应当修改哪一处；生成过程缺少反馈，单次输出无法证明自身正确。测试补足第三项：能够运行并通过断言，就可以认为结果正确；运行失败时，报错文本给出最精确的失败信号。

## 闭环架构与三个部件

代码 Agent 的闭环由人设定的目标与验收标准包住，内部是有限轮次的 Agent 循环。

\`\`\`text
┌───────────── 人：目标 + 验收标准（测试）─────────────┐
│  ┌──────────── Agent 循环（最多 N 轮）────────────┐  │
│  │ ① 代码检索：搜/读文件，定位改动点             │  │
│  │ ② 生成 diff →（高风险时）请求人确认            │  │
│  │ ③ 沙箱执行：测试与构建，超时即断               │  │
│  │ ④ 读反馈：失败回 ②；通过则输出改动供人审阅     │  │
│  └──────────────────────────────────────────────┘  │
│  护栏带：权限最小化 | 超时与预算 | 依赖隔离 | 审计日志  │
└────────────────────────────────────────────────────┘
\`\`\`

三个部件各自承担一项职责。代码检索回答「改哪里」：关键词搜索、符号引用与语义检索把目标缩进有限上下文，原则是按需读取文件，避免整仓灌入，因为仓库规模常比上下文窗口大数个数量级。沙箱执行回答「是否允许运行」：隔离强度从硬到软依次为容器或虚拟机、OS 沙箱（文件系统白名单与网络代理域名白名单）、临时目录加超时；最小纪律包括超时必设、网络默认关闭、依赖隔离重建。测试反馈闭环回答「结果是否正确」：失败、修改、通过构成迭代，直到测试通过或触达迭代上限；反馈必须结构化，说明失败的用例、断言值与回溯行，否则模型无法从输出中定位问题；测试通过并不意味着直接合入，改动仍需人工审阅 diff。

在形态分类中，代码 Agent 默认属于任务型并加自动闸门：测试承担自动验收，合入前由人审阅差异，危险命令退回辅助型并逐条确认。课程助教的作业批改是该闭环的最小实例：学员提交 \`geometry.py\` 与可见测试，助教在沙箱副本中运行测试、定位失败行、生成批注与修改建议，不修改学员仓库；权限设计为学员仓库只读、批注文件可写，批注与评分经人审阅。

## 真实产品的权限与沙箱设计

Claude Code 与 Copilot 系列提供了两组有代表性的产品形态。

| 维度 | Claude Code（本地 CLI） | Copilot 系列（IDE 内或云端） |
|---|---|---|
| 运行位置 | 终端 CLI，运行在开发者机器或容器、虚拟机中 | VS Code 的 Agent 模式在 IDE 内结对；云端 Coding Agent 在 GitHub Actions 中异步执行 |
| 工具面 | 读、编辑、搜索、Bash、WebFetch、MCP | 文件编辑、内置终端命令、测试输出监视；同样可扩展 MCP |
| 权限模型 | plan（只读规划）、acceptEdits（自动接受文件编辑与常见文件系统命令）、auto（分类器模型审阅动作），另有 allow/deny/ask 规则 | Agent 模式自动编辑并运行命令，命令先展示、人可修改；云端 Agent 只能推送其创建的 copilot/ 分支，并以 PR 交人审阅 |
| 沙箱 | Bash 沙箱只写工作目录等白名单路径，网络经代理按域名白名单放行；无人值守运行再加容器或虚拟机 | IDE 终端沿用本地权限；云端在隔离环境中运行 |
| 迭代闭环 | 报错回填、再改、再跑直到测试通过；checkpoint 可回退 | 监视终端与测试输出并自动纠错；命令支持超时 |
| 人的闸门 | 高危命令与新域名需要确认；跳过权限的旗标只建议在隔离环境中使用 | 人审命令、人审 PR 合入 |

两种产品都把自主执行置于护栏之后。Claude Code 依靠沙箱、分类器与权限模式，Copilot 依靠命令审阅、隔离环境与 PR 门禁。没有任何产品提供无护栏的完全自主；每提高一档自主度，都需要更严格的护栏承担相应风险。

## 风险清单与护栏

生成代码可以执行意味着高权限。同一个模型在问答场景中最多输出错误文本，在代码 Agent 中却可能删除文件或推送错误提交。因此代码 Agent 在形态分类中位于工具权限最高的一档，护栏带也最厚。

| 风险 | 后果 | 护栏 |
|---|---|---|
| 提示注入（README、Issue 或网页文本中藏有指令） | Agent 执行攻击者的命令 | 沙箱兜底，高敏工具按来源授权 |
| 死循环（修改、报错、再修改） | 消耗预算，破坏仓库 | 迭代上限、预算上限、命令超时 |
| 依赖投毒 | 安装依赖时执行恶意脚本 | 网络白名单、内网源、依赖锁定 |
| 破坏性操作 | 删除文件、误 push | deny 规则、受保护路径、人工确认 |
| 上下文膨胀 | 整仓内容灌满上下文窗口 | 检索式取文件，按需入窗 |

提示注入需要区分信任来源。README、Issue 或网页中的文本与用户指令进入同一上下文，模型可能按攻击者意图调用工具；防线包括沙箱兜底、高敏工具按来源授权，以及对仓库文本的隔离处理。其余风险的应对分别是：死循环通过迭代上限、预算上限与命令超时控制；依赖投毒通过网络白名单、内网源与依赖锁定限制；破坏性操作通过 deny 规则、受保护路径与人工确认拦截；上下文膨胀通过检索式取文件解决。

## 最小闭环与测试覆盖边界

下面的程序把三个部件压缩成约一百行。它在系统临时目录中创建沙箱副本，运行测试、读取报错、应用补丁，最多迭代五轮。真实系统由大语言模型决定补丁内容，本程序用规则替身完成决策，以便离线运行。

\`\`\`python
# code_agent_demo.py —— 最小代码 Agent：沙箱执行 + 测试反馈闭环（纯 Python 3，零依赖）
import os
import subprocess
import tempfile
from pathlib import Path

GEOMETRY_BUGGY = """\\
def area_of_rect(width, height):
    return width + height

def perimeter_of_rect(width, height):
    return width * height
"""

TESTS = """\\
import unittest
from geometry import area_of_rect, perimeter_of_rect

class GeometryTest(unittest.TestCase):
    def test_area(self):
        self.assertEqual(area_of_rect(3, 4), 12)

    def test_perimeter(self):
        self.assertEqual(perimeter_of_rect(3, 4), 14)

if __name__ == "__main__":
    unittest.main()
"""

# 模型替身规则：失败标记 -> 旧片段 -> 新片段（真实系统由 LLM 决策）
FIX_RULES = [
    ("FAIL: test_perimeter",
     "def perimeter_of_rect(width, height):\\n    return width * height",
     "def perimeter_of_rect(width, height):\\n    return 2 * (width + height)"),
    ("FAIL: test_area", "return width + height", "return width * height"),
]

def make_workspace():
    """创建沙箱工作区：将学员仓库复制到系统临时目录，便于安全修改。"""
    workdir = Path(tempfile.mkdtemp(prefix="agent_sandbox_"))
    (workdir / "geometry.py").write_text(GEOMETRY_BUGGY, encoding="utf-8")
    (workdir / "test_geometry.py").write_text(TESTS, encoding="utf-8")
    return workdir

def run_tests(workdir, timeout=10):
    """沙箱执行：超时即断；真实系统换成容器/OS 沙箱并加网络白名单。"""
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")  # 禁字节码缓存：防同秒内改完仍跑旧代码
    try:
        proc = subprocess.run(
            ["python3", "-m", "unittest", "-v", "test_geometry"],
            cwd=str(workdir), capture_output=True, text=True, timeout=timeout,
            env=env)
        return {"ok": proc.returncode == 0, "timed_out": False,
                "output": proc.stdout + proc.stderr}
    except subprocess.TimeoutExpired as exc:
        return {"ok": False, "timed_out": True, "output": str(exc)}

def decide_fix(test_output):
    """读报错出补丁：按失败标记挑规则；真实系统这一步是 LLM 的 Thought。"""
    for trigger, old, new in FIX_RULES:
        if trigger in test_output:
            return old, new
    return None, None

def apply_patch(workdir, old, new):
    """把补丁落进沙箱副本；真实系统先产出 diff 供人审。"""
    path = workdir / "geometry.py"
    source = path.read_text(encoding="utf-8")
    if old not in source:
        return False
    path.write_text(source.replace(old, new, 1), encoding="utf-8")
    return True

def main():
    workdir = make_workspace()
    max_attempts = 5
    print("沙箱工作区: %s" % workdir)
    for attempt in range(1, max_attempts + 1):
        result = run_tests(workdir, timeout=10)
        if result["timed_out"]:
            print("第 %d 轮：测试超时被截断，终止本轮（真实系统按预算计费并告警）" % attempt)
            return 2
        if result["ok"]:
            print("第 %d 轮：全部测试通过——闭环收敛，输出改动供人审阅后合入" % attempt)
            return 0
        print("第 %d 轮：测试失败，读报错定位……" % attempt)
        old, new = decide_fix(result["output"])
        if old is None or not apply_patch(workdir, old, new):
            print("没有可用修复策略，转人工——模型不应无限尝试")
            return 3
        print("  替换 %r 为 %r" % (old.splitlines()[-1].strip(), new.splitlines()[-1].strip()))
    print("超过 %d 轮仍未通过，挂起转人工" % max_attempts)
    return 1

if __name__ == "__main__":
    raise SystemExit(main())
\`\`\`

前两轮各失败一次并各应用一个补丁，第三轮全部通过。向 \`TESTS\` 加入 \`time.sleep(20)\` 用例后，第一轮会被 \`timeout=10\` 截断，退出码为 2，可用于观察超时路径。把 \`GEOMETRY_BUGGY\` 中的 \`width + height\` 改为 \`width / height\` 后，规则无法匹配，退出码为 3，进入转人工路径。模型不应无限尝试，这条纪律比改对代码更难维持。

闭环质量的上限是测试覆盖。测试遗漏的行为，Agent 与使用者都无法看见；测试通过只说明本次改动没有触发已有断言，不说明仓库状态正确。排错时可关注几类信号：反复修改同一处仍然失败，通常说明反馈不结构化，模型没有读到真正的断言值；沙箱内通过而宿主机失败，通常来自依赖或环境差异，需要依赖锁定与和 CI 同构的镜像；运行立即超时，通常意味着测试中存在死循环或网络等待；仓库中出现可疑指令文本，应按提示注入处理。跨数十个文件的大重构超出单 Agent 上下文时，应交由规划分解或多 Agent 协作，而不是延长循环。上下文是预算，塞入的内容越多，模型在中间丢失目标的概率越高。

## 要点

- 代码 Agent 的交付物是经过测试验证的仓库改动，带有文件与进程副作用。
- 代码检索定位修改点，沙箱执行限制运行环境，测试反馈提供客观判定。
- 测试通过只覆盖已有断言，不能证明仓库状态或目标本身正确。
- Claude Code 以权限模式、沙箱和分类器约束自主执行，其中 acceptEdits 自动接受文件编辑；Copilot 以命令审阅、隔离环境与 PR 门禁约束云端执行。
- 自主度每提高一档，都需要更严格的护栏承担相应风险。
`;export{e as default};
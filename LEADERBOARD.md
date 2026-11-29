# The unknot leaderboard

105 of the most starred TypeScript repositories of the AI ecosystem, read by `unknot` with zero configuration on 2026-11-29: 395,184 source files, 9,057 structural findings. 125 repositories were scanned; the 105 with at least 200 source files are ranked.

A knot is a place where the structure of the code works against the next change: folders that import each other, classes that reach into each other's state, wrappers that wrap nothing, props carried through components that never use them. The score is the knot index: findings weighted by how hard each kind is to undo, per 1000 source files. Lower is better.

Grades: A: 8 · B: 11 · C: 23 · D: 28 · F: 35

## The 15 cleanest

| # | Grade | Repository | Stars | Files | Knot index | Cycles | Tangles | Field leaks | Prop drilling | Long files, wide folders | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | A | [walkinglabs/learn-harness-engineering](https://github.com/walkinglabs/learn-harness-engineering) | 26k | 430 | 0.0 | 0 | 0 | 0 | 0 | 0 | `fe2c4eb` |
| 2 | A | [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything) | 95k | 204 | 2.0 | 0 | 0 | 0 | 0 | 1 | `b232f35` |
| 3 | A | [corsairdev/corsair](https://github.com/corsairdev/corsair) | 16k | 12,713 | 5.3 | 9 | 0 | 0 | 0 | 24 | `778f596` |
| 4 | A | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | 129k | 1,662 | 10.7 | 4 | 0 | 0 | 0 | 2 | `0e5b2e6` |
| 5 | A | [millionco/react-doctor](https://github.com/millionco/react-doctor) | 15k | 4,920 | 10.9 | 3 | 0 | 0 | 2 | 37 | `b6ba66e` |
| 6 | A | [yamadashy/repomix](https://github.com/yamadashy/repomix) | 29k | 244 | 11.9 | 1 | 0 | 0 | 0 | 0 | `7bde93e` |
| 7 | A | [ParadevAI/Paradev](https://github.com/ParadevAI/Paradev) | 17k | 11,109 | 15.4 | 23 | 0 | 0 | 31 | 20 | `09ce262` |
| 8 | A | [vercel/ai](https://github.com/vercel/ai) | 28k | 2,732 | 16.7 | 4 | 0 | 3 | 2 | 23 | `0411a13` |
| 9 | B | [openclaw/openclaw](https://github.com/openclaw/openclaw) | 395k | 27,273 | 18.1 | 6 | 0 | 179 | 8 | 168 | `4934b24` |
| 10 | B | [hypit-ai/hypit](https://github.com/hypit-ai/hypit) | 32k | 731 | 18.4 | 6 | 0 | 0 | 0 | 1 | `e4abc8b` |
| 11 | B | [HBAI-Ltd/Toonflow-app](https://github.com/HBAI-Ltd/Toonflow-app) | 23k | 2,037 | 18.6 | 8 | 0 | 1 | 0 | 8 | `eecf515` |
| 12 | B | [nukeop/nuclear](https://github.com/nukeop/nuclear) | 19k | 999 | 18.9 | 4 | 0 | 0 | 0 | 3 | `7462fa4` |
| 13 | B | [botpress/botpress](https://github.com/botpress/botpress) | 15k | 2,520 | 20.2 | 15 | 0 | 10 | 0 | 2 | `5e29a77` |
| 14 | B | [modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) | 14k | 265 | 20.4 | 3 | 0 | 0 | 0 | 0 | `5ee54ee` |
| 15 | B | [ComposioHQ/composio](https://github.com/ComposioHQ/composio) | 31k | 1,139 | 21.2 | 4 | 0 | 1 | 0 | 5 | `915440f` |

## The 15 knottiest

| # | Grade | Repository | Stars | Files | Knot index | Cycles | Tangles | Field leaks | Prop drilling | Long files, wide folders | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 105 | F | [teambit/bit](https://github.com/teambit/bit) | 19k | 2,697 | 128.5 | 12 | 223 | 62 | 2 | 5 | `2d98198` |
| 104 | F | [siyuan-note/siyuan](https://github.com/siyuan-note/siyuan) | 47k | 1,443 | 102.7 | 16 | 42 | 45 | 0 | 32 | `c901a60` |
| 103 | F | [novuhq/novu](https://github.com/novuhq/novu) | 40k | 7,524 | 84.0 | 52 | 2 | 1 | 47 | 23 | `14400ef` |
| 102 | F | [can1357/oh-my-pi](https://github.com/can1357/oh-my-pi) | 40k | 3,720 | 80.0 | 24 | 6 | 39 | 1 | 84 | `e951857` |
| 101 | F | [eclipse-theia/theia](https://github.com/eclipse-theia/theia) | 22k | 2,804 | 79.1 | 30 | 26 | 21 | 5 | 16 | `4f8c409` |
| 100 | F | [continuedev/continue](https://github.com/continuedev/continue) | 37k | 1,257 | 77.4 | 19 | 6 | 5 | 1 | 2 | `5522c6f` |
| 99 | F | [QwenLM/qwen-code](https://github.com/QwenLM/qwen-code) | 31k | 6,950 | 75.9 | 39 | 44 | 71 | 18 | 208 | `e00cf68` |
| 98 | F | [getpaseo/paseo](https://github.com/getpaseo/paseo) | 26k | 3,254 | 73.0 | 11 | 0 | 1 | 93 | 54 | `2636c43` |
| 97 | F | [udecode/plate](https://github.com/udecode/plate) | 17k | 2,404 | 72.7 | 30 | 2 | 6 | 1 | 77 | `01f2e43` |
| 96 | F | [langfuse/langfuse](https://github.com/langfuse/langfuse) | 38k | 5,505 | 70.9 | 17 | 0 | 0 | 43 | 43 | `8a96555` |
| 95 | F | [docmost/docmost](https://github.com/docmost/docmost) | 22k | 1,807 | 68.6 | 18 | 1 | 4 | 6 | 1 | `1f5e550` |
| 94 | F | [open-metadata/OpenMetadata](https://github.com/open-metadata/OpenMetadata) | 16k | 5,020 | 68.5 | 19 | 1 | 10 | 19 | 28 | `b1739c1` |
| 93 | F | [google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli) | 109k | 1,129 | 67.5 | 13 | 29 | 3 | 1 | 21 | `60f8082` |
| 92 | F | [yc-software/qm](https://github.com/yc-software/qm) | 16k | 1,147 | 65.7 | 11 | 0 | 18 | 0 | 18 | `739165c` |
| 91 | F | [pingdotgg/t3code](https://github.com/pingdotgg/t3code) | 80k | 4,903 | 59.6 | 16 | 0 | 2 | 33 | 119 | `852d86e` |

## Everyone

<details><summary>All 105 repositories</summary>

| # | Grade | Repository | Stars | Files | Knot index | Cycles | Tangles | Field leaks | Prop drilling | Long files, wide folders | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | A | [walkinglabs/learn-harness-engineering](https://github.com/walkinglabs/learn-harness-engineering) | 26k | 430 | 0.0 | 0 | 0 | 0 | 0 | 0 | `fe2c4eb` |
| 2 | A | [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything) | 95k | 204 | 2.0 | 0 | 0 | 0 | 0 | 1 | `b232f35` |
| 3 | A | [corsairdev/corsair](https://github.com/corsairdev/corsair) | 16k | 12,713 | 5.3 | 9 | 0 | 0 | 0 | 24 | `778f596` |
| 4 | A | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | 129k | 1,662 | 10.7 | 4 | 0 | 0 | 0 | 2 | `0e5b2e6` |
| 5 | A | [millionco/react-doctor](https://github.com/millionco/react-doctor) | 15k | 4,920 | 10.9 | 3 | 0 | 0 | 2 | 37 | `b6ba66e` |
| 6 | A | [yamadashy/repomix](https://github.com/yamadashy/repomix) | 29k | 244 | 11.9 | 1 | 0 | 0 | 0 | 0 | `7bde93e` |
| 7 | A | [ParadevAI/Paradev](https://github.com/ParadevAI/Paradev) | 17k | 11,109 | 15.4 | 23 | 0 | 0 | 31 | 20 | `09ce262` |
| 8 | A | [vercel/ai](https://github.com/vercel/ai) | 28k | 2,732 | 16.7 | 4 | 0 | 3 | 2 | 23 | `0411a13` |
| 9 | B | [openclaw/openclaw](https://github.com/openclaw/openclaw) | 395k | 27,273 | 18.1 | 6 | 0 | 179 | 8 | 168 | `4934b24` |
| 10 | B | [hypit-ai/hypit](https://github.com/hypit-ai/hypit) | 32k | 731 | 18.4 | 6 | 0 | 0 | 0 | 1 | `e4abc8b` |
| 11 | B | [HBAI-Ltd/Toonflow-app](https://github.com/HBAI-Ltd/Toonflow-app) | 23k | 2,037 | 18.6 | 8 | 0 | 1 | 0 | 8 | `eecf515` |
| 12 | B | [nukeop/nuclear](https://github.com/nukeop/nuclear) | 19k | 999 | 18.9 | 4 | 0 | 0 | 0 | 3 | `7462fa4` |
| 13 | B | [botpress/botpress](https://github.com/botpress/botpress) | 15k | 2,520 | 20.2 | 15 | 0 | 10 | 0 | 2 | `5e29a77` |
| 14 | B | [modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) | 14k | 265 | 20.4 | 3 | 0 | 0 | 0 | 0 | `5ee54ee` |
| 15 | B | [ComposioHQ/composio](https://github.com/ComposioHQ/composio) | 31k | 1,139 | 21.2 | 4 | 0 | 1 | 0 | 5 | `915440f` |
| 16 | B | [ahmedkhaleel2004/gitdiagram](https://github.com/ahmedkhaleel2004/gitdiagram) | 19k | 434 | 23.8 | 2 | 0 | 0 | 0 | 0 | `dae121c` |
| 17 | B | [ruvnet/ruflo](https://github.com/ruvnet/ruflo) | 82k | 2,469 | 24.4 | 9 | 0 | 5 | 0 | 25 | `48b04dc` |
| 18 | B | [czlonkowski/n8n-mcp](https://github.com/czlonkowski/n8n-mcp) | 23k | 277 | 25.1 | 2 | 0 | 0 | 0 | 6 | `cad5283` |
| 19 | B | [nexu-io/openmotion](https://github.com/nexu-io/openmotion) | 16k | 2,683 | 25.8 | 8 | 0 | 0 | 14 | 22 | `4061722` |
| 20 | C | [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io) | 37k | 265 | 27.4 | 2 | 0 | 0 | 0 | 4 | `9534a66` |
| 21 | C | [thesysdev/openui](https://github.com/thesysdev/openui) | 16k | 2,634 | 27.4 | 14 | 0 | 0 | 8 | 6 | `7ce17a1` |
| 22 | C | [cheaper-inference/OmniRoute](https://github.com/cheaper-inference/OmniRoute) | 90k | 7,323 | 29.0 | 17 | 0 | 2 | 18 | 50 | `6f05884` |
| 23 | C | [activepieces/activepieces](https://github.com/activepieces/activepieces) | 26k | 22,368 | 29.1 | 172 | 0 | 1 | 9 | 60 | `98c6c8e` |
| 24 | C | [danielmiessler/LifeOS](https://github.com/danielmiessler/LifeOS) | 20k | 1,815 | 29.1 | 8 | 0 | 0 | 0 | 18 | `94bd8f2` |
| 25 | C | [nanobrowser/nanobrowser](https://github.com/nanobrowser/nanobrowser) | 14k | 285 | 29.1 | 4 | 0 | 0 | 0 | 1 | `f24c0cb` |
| 26 | C | [browserbase/stagehand](https://github.com/browserbase/stagehand) | 26k | 711 | 29.2 | 3 | 5 | 0 | 0 | 3 | `97ff3e1` |
| 27 | C | [lidge-jun/opencodex](https://github.com/lidge-jun/opencodex) | 19k | 3,382 | 29.5 | 9 | 0 | 0 | 0 | 37 | `8ef1526` |
| 28 | C | [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) | 287k | 3,753 | 29.7 | 11 | 12 | 15 | 14 | 15 | `4b399c3` |
| 29 | C | [milind-soni/OpenMausBot](https://github.com/milind-soni/OpenMausBot) | 28k | 2,585 | 29.8 | 11 | 0 | 12 | 4 | 14 | `c95c60e` |
| 30 | C | [coleam00/Archon](https://github.com/coleam00/Archon) | 24k | 1,597 | 30.0 | 10 | 0 | 3 | 1 | 6 | `8b013fb` |
| 31 | C | [simstudioai/sim](https://github.com/simstudioai/sim) | 30k | 18,616 | 30.7 | 31 | 0 | 0 | 7 | 171 | `1814ccd` |
| 32 | C | [fathah/hermes-desktop](https://github.com/fathah/hermes-desktop) | 15k | 624 | 30.8 | 3 | 0 | 0 | 0 | 7 | `adae3ce` |
| 33 | C | [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) | 76k | 236 | 31.7 | 3 | 0 | 0 | 0 | 2 | `f1cd852` |
| 34 | C | [morluto/rea](https://github.com/morluto/rea) | 479k | 3,293 | 32.1 | 6 | 0 | 24 | 0 | 50 | `e8b2578` |
| 35 | C | [code-yeongyu/oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent) | 71k | 5,707 | 32.4 | 30 | 0 | 3 | 0 | 29 | `a110e42` |
| 36 | C | [waooAI/waoowaoo](https://github.com/waooAI/waoowaoo) | 15k | 917 | 32.9 | 5 | 0 | 0 | 0 | 3 | `dfec20e` |
| 37 | C | [koala73/worldmonitor](https://github.com/koala73/worldmonitor) | 91k | 1,347 | 33.4 | 5 | 0 | 0 | 0 | 28 | `da8887b` |
| 38 | C | [nocobase/nocobase](https://github.com/nocobase/nocobase) | 25k | 4,980 | 34.0 | 26 | 1 | 2 | 5 | 30 | `1f0b485` |
| 39 | C | [linshenkx/prompt-optimizer](https://github.com/linshenkx/prompt-optimizer) | 43k | 870 | 34.6 | 7 | 0 | 0 | 0 | 8 | `0c09923` |
| 40 | C | [openai/codex-security](https://github.com/openai/codex-security) | 14k | 563 | 34.8 | 2 | 0 | 9 | 0 | 13 | `256cddf` |
| 41 | C | [ag-ui-protocol/ag-ui](https://github.com/ag-ui-protocol/ag-ui) | 22k | 354 | 35.2 | 2 | 2 | 4 | 0 | 5 | `ed94ca4` |
| 42 | C | [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | 90k | 2,733 | 35.4 | 8 | 0 | 0 | 13 | 40 | `a3c190d` |
| 43 | D | [nanocoai/nanoclaw](https://github.com/nanocoai/nanoclaw) | 31k | 298 | 36.8 | 4 | 0 | 1 | 0 | 1 | `9774cb5` |
| 44 | D | [rohitg00/agentmemory](https://github.com/rohitg00/agentmemory) | 31k | 295 | 37.0 | 4 | 0 | 0 | 0 | 4 | `5c9e2e6` |
| 45 | D | [Dokploy/dokploy](https://github.com/Dokploy/dokploy) | 39k | 1,001 | 37.7 | 10 | 0 | 0 | 1 | 5 | `6b02c8d` |
| 46 | D | [chatboxai/chatbox](https://github.com/chatboxai/chatbox) | 43k | 1,477 | 38.0 | 7 | 0 | 0 | 0 | 11 | `446bcf4` |
| 47 | D | [supabase/supabase](https://github.com/supabase/supabase) | 116k | 6,867 | 38.0 | 24 | 0 | 0 | 15 | 17 | `5d89795` |
| 48 | D | [onlook-dev/onlook](https://github.com/onlook-dev/onlook) | 28k | 1,361 | 38.5 | 3 | 0 | 0 | 5 | 10 | `1648c3a` |
| 49 | D | [every-app/open-seo](https://github.com/every-app/open-seo) | 29k | 1,366 | 39.0 | 2 | 0 | 2 | 3 | 4 | `6f68494` |
| 50 | D | [siteboon/claudecodeui](https://github.com/siteboon/claudecodeui) | 15k | 647 | 39.1 | 3 | 0 | 0 | 20 | 1 | `a2b4852` |
| 51 | D | [dyad-sh/dyad](https://github.com/dyad-sh/dyad) | 22k | 1,636 | 39.5 | 6 | 0 | 0 | 0 | 30 | `3abec41` |
| 52 | D | [coze-dev/coze-studio](https://github.com/coze-dev/coze-studio) | 22k | 7,522 | 39.9 | 42 | 4 | 17 | 37 | 7 | `fefb05f` |
| 53 | D | [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | 28k | 1,546 | 40.1 | 3 | 0 | 25 | 2 | 23 | `4850744` |
| 54 | D | [Infisical/infisical](https://github.com/Infisical/infisical) | 31k | 8,732 | 40.4 | 19 | 0 | 0 | 16 | 70 | `264bafd` |
| 55 | D | [oblien/openship](https://github.com/oblien/openship) | 15k | 3,947 | 41.0 | 14 | 0 | 0 | 7 | 42 | `d27058e` |
| 56 | D | [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio) | 54k | 6,574 | 41.5 | 20 | 13 | 6 | 47 | 34 | `ed40bb2` |
| 57 | D | [NVIDIA/NemoClaw](https://github.com/NVIDIA/NemoClaw) | 23k | 1,993 | 41.6 | 2 | 0 | 0 | 0 | 47 | `9e19705` |
| 58 | D | [YishenTu/claudian](https://github.com/YishenTu/claudian) | 16k | 850 | 42.2 | 6 | 3 | 5 | 0 | 2 | `2fe7556` |
| 59 | D | [backnotprop/plannotator](https://github.com/backnotprop/plannotator) | 15k | 3,416 | 43.5 | 16 | 0 | 6 | 23 | 39 | `791ad24` |
| 60 | D | [iOfficeAI/AionUi](https://github.com/iOfficeAI/AionUi) | 35k | 918 | 43.5 | 7 | 0 | 0 | 0 | 1 | `e108b6b` |
| 61 | D | [Kilo-Org/kilocode](https://github.com/Kilo-Org/kilocode) | 28k | 4,062 | 43.6 | 21 | 0 | 3 | 4 | 34 | `b12e612` |
| 62 | D | [OpenHands/OpenHands](https://github.com/OpenHands/OpenHands) | 94k | 1,520 | 43.7 | 1 | 0 | 0 | 7 | 13 | `6deb332` |
| 63 | D | [firecrawl/firecrawl](https://github.com/firecrawl/firecrawl) | 210k | 274 | 44.4 | 3 | 0 | 1 | 0 | 7 | `68291b7` |
| 64 | D | [yikart/AiToEarn](https://github.com/yikart/AiToEarn) | 29k | 1,445 | 44.7 | 10 | 0 | 0 | 3 | 1 | `2188332` |
| 65 | D | [CopilotKit/CopilotKit](https://github.com/CopilotKit/CopilotKit) | 39k | 1,630 | 45.9 | 13 | 3 | 4 | 0 | 10 | `9d0881d` |
| 66 | D | [paperclipai/paperclip](https://github.com/paperclipai/paperclip) | 117k | 6,280 | 46.0 | 22 | 0 | 22 | 20 | 149 | `85ad16b` |
| 67 | D | [OrchestratorInc/agent-orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) | 15k | 1,988 | 46.5 | 7 | 0 | 0 | 41 | 31 | `4ff6010` |
| 68 | D | [lobehub/lobehub](https://github.com/lobehub/lobehub) | 86k | 15,727 | 46.8 | 48 | 27 | 6 | 19 | 45 | `6712249` |
| 69 | D | [voyager-crew/voyager](https://github.com/voyager-crew/voyager) | 21k | 1,944 | 46.8 | 8 | 0 | 23 | 1 | 10 | `74a411d` |
| 70 | D | [RSSNext/Folo](https://github.com/RSSNext/Folo) | 39k | 2,493 | 47.3 | 17 | 1 | 0 | 1 | 3 | `292d15d` |
| 71 | F | [reactive-resume/reactive-resume](https://github.com/reactive-resume/reactive-resume) | 46k | 1,485 | 48.2 | 9 | 0 | 0 | 1 | 7 | `897bcf8` |
| 72 | F | [TencentCloud/TencentDB-Agent-Memory](https://github.com/TencentCloud/TencentDB-Agent-Memory) | 31k | 1,001 | 48.8 | 8 | 1 | 21 | 0 | 15 | `3eb5b04` |
| 73 | F | [labring/FastGPT](https://github.com/labring/FastGPT) | 30k | 4,057 | 48.8 | 19 | 0 | 0 | 8 | 4 | `668e966` |
| 74 | F | [pascalorg/editor](https://github.com/pascalorg/editor) | 26k | 3,135 | 49.2 | 22 | 0 | 6 | 12 | 44 | `48df8b3` |
| 75 | F | [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) | 120k | 1,132 | 49.2 | 3 | 2 | 2 | 4 | 13 | `9b3b78d` |
| 76 | F | [puckeditor/puck](https://github.com/puckeditor/puck) | 14k | 386 | 49.6 | 5 | 0 | 0 | 0 | 1 | `aea29a7` |
| 77 | F | [XiaomiMiMo/MiMo-Code](https://github.com/XiaomiMiMo/MiMo-Code) | 14k | 747 | 49.7 | 4 | 0 | 0 | 0 | 12 | `c538fab` |
| 78 | F | [LibreChat-AI/LibreChat](https://github.com/LibreChat-AI/LibreChat) | 48k | 4,169 | 50.9 | 14 | 0 | 19 | 8 | 60 | `4700c44` |
| 79 | F | [triggerdotdev/trigger.dev](https://github.com/triggerdotdev/trigger.dev) | 17k | 3,947 | 51.4 | 17 | 1 | 6 | 21 | 55 | `e0e60ff` |
| 80 | F | [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) | 19k | 571 | 52.2 | 6 | 1 | 1 | 0 | 2 | `36725ee` |
| 81 | F | [n8n-io/n8n](https://github.com/n8n-io/n8n) | 212k | 15,575 | 52.9 | 52 | 46 | 182 | 0 | 80 | `476398b` |
| 82 | F | [rowboatlabs/rowboat](https://github.com/rowboatlabs/rowboat) | 18k | 1,248 | 53.3 | 7 | 0 | 1 | 13 | 19 | `03a81c2` |
| 83 | F | [Yeachan-Heo/oh-my-claudecode](https://github.com/Yeachan-Heo/oh-my-claudecode) | 41k | 654 | 53.5 | 8 | 0 | 0 | 0 | 14 | `b8fe868` |
| 84 | F | [kortix-ai/CompanyOS](https://github.com/kortix-ai/CompanyOS) | 21k | 7,394 | 54.9 | 50 | 0 | 3 | 40 | 61 | `bdaaa4f` |
| 85 | F | [stablyai/orca](https://github.com/stablyai/orca) | 139k | 30,118 | 55.0 | 28 | 11 | 86 | 65 | 67 | `055555d` |
| 86 | F | [NanmiCoder/cc-haha](https://github.com/NanmiCoder/cc-haha) | 16k | 3,799 | 56.1 | 26 | 0 | 1 | 6 | 68 | `caf7d65` |
| 87 | F | [getmaxun/maxun](https://github.com/getmaxun/maxun) | 19k | 208 | 56.1 | 5 | 0 | 0 | 0 | 9 | `887c519` |
| 88 | F | [Twigpine/openclaude](https://github.com/Twigpine/openclaude) | 35k | 2,579 | 56.4 | 19 | 0 | 0 | 6 | 42 | `9b92b89` |
| 89 | F | [leon-ai/leon](https://github.com/leon-ai/leon) | 18k | 1,149 | 57.3 | 7 | 13 | 4 | 0 | 9 | `508e96f` |
| 90 | F | [mastra-ai/mastra](https://github.com/mastra-ai/mastra) | 30k | 10,658 | 58.4 | 59 | 49 | 34 | 19 | 105 | `da7f47f` |
| 91 | F | [pingdotgg/t3code](https://github.com/pingdotgg/t3code) | 80k | 4,903 | 59.6 | 16 | 0 | 2 | 33 | 119 | `852d86e` |
| 92 | F | [yc-software/qm](https://github.com/yc-software/qm) | 16k | 1,147 | 65.7 | 11 | 0 | 18 | 0 | 18 | `739165c` |
| 93 | F | [google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli) | 109k | 1,129 | 67.5 | 13 | 29 | 3 | 1 | 21 | `60f8082` |
| 94 | F | [open-metadata/OpenMetadata](https://github.com/open-metadata/OpenMetadata) | 16k | 5,020 | 68.5 | 19 | 1 | 10 | 19 | 28 | `b1739c1` |
| 95 | F | [docmost/docmost](https://github.com/docmost/docmost) | 22k | 1,807 | 68.6 | 18 | 1 | 4 | 6 | 1 | `1f5e550` |
| 96 | F | [langfuse/langfuse](https://github.com/langfuse/langfuse) | 38k | 5,505 | 70.9 | 17 | 0 | 0 | 43 | 43 | `8a96555` |
| 97 | F | [udecode/plate](https://github.com/udecode/plate) | 17k | 2,404 | 72.7 | 30 | 2 | 6 | 1 | 77 | `01f2e43` |
| 98 | F | [getpaseo/paseo](https://github.com/getpaseo/paseo) | 26k | 3,254 | 73.0 | 11 | 0 | 1 | 93 | 54 | `2636c43` |
| 99 | F | [QwenLM/qwen-code](https://github.com/QwenLM/qwen-code) | 31k | 6,950 | 75.9 | 39 | 44 | 71 | 18 | 208 | `e00cf68` |
| 100 | F | [continuedev/continue](https://github.com/continuedev/continue) | 37k | 1,257 | 77.4 | 19 | 6 | 5 | 1 | 2 | `5522c6f` |
| 101 | F | [eclipse-theia/theia](https://github.com/eclipse-theia/theia) | 22k | 2,804 | 79.1 | 30 | 26 | 21 | 5 | 16 | `4f8c409` |
| 102 | F | [can1357/oh-my-pi](https://github.com/can1357/oh-my-pi) | 40k | 3,720 | 80.0 | 24 | 6 | 39 | 1 | 84 | `e951857` |
| 103 | F | [novuhq/novu](https://github.com/novuhq/novu) | 40k | 7,524 | 84.0 | 52 | 2 | 1 | 47 | 23 | `14400ef` |
| 104 | F | [siyuan-note/siyuan](https://github.com/siyuan-note/siyuan) | 47k | 1,443 | 102.7 | 16 | 42 | 45 | 0 | 32 | `c901a60` |
| 105 | F | [teambit/bit](https://github.com/teambit/bit) | 19k | 2,697 | 128.5 | 12 | 223 | 62 | 2 | 5 | `2d98198` |

</details>

## How it was measured

- The list: GitHub search for TypeScript repositories under the topics ai, llm, agents, ai-agents, agent, mcp, claude, claude-code, openai and chatgpt, pushed since May 2026, not archived, not forks, the top 125 by stars. The list is in [bench/repos.json](bench/repos.json).
- Each repository is cloned at the commit in the table and read with `unknot --all --format json`: default rules, default thresholds, no configuration file.
- Repositories are read as cloned, without installing dependencies. In 34 of the 105 some imports of the project's own code (mostly files generated at build time that are not in the repository) are not followed, so their numbers are a lower bound; the count per repository is in the results.
- Weights: a module cycle 5, plus half a point for every folder in it beyond the first two; import cycle, tangle, field leak, forwardRef 3; wide injection, shallow module, prop drilling 2; long file, wide directory 1.
- One design decision counts once. Field leaks count once per class, prop drilling once per component it starts in, and tangles as the number of hub classes that explain them: a god object tangled with 27 services is one knot, not 27. A folder cycle is the exception, because its size is the cost: two folders that import each other are one knot, a thousand folders in one loop are a codebase that cannot be taken apart. A pair already reported as forwardRef is not counted again as a tangle.
- The score divides by the number of files plus 300, so a handful of findings in a small project does not sink it.
- Only hand-written product source is read: tests, generated files, vendored code, examples, demos and benchmarks are left out.
- Grades: A up to a knot index of 18, B up to 27, C up to 36, D up to 48, F above. The cuts are fixed numbers in the tool, the same since 0.1.0: a grade does not depend on how other repositories score. Repositories under 200 source files are scanned and left out of the ranking.
- Every finding with its files and lines is in [bench/results/](bench/results).
- Checked by hand, three times. Independent reviewers compared 260 findings line by line with the source: 95 from 8 repositories across the ranking, then 165 from the 10 lowest-graded ones. 188 were plainly right, 51 were debatable design calls and 21 were wrong. Every cause of a wrong one became a rule fix with a test, and all 125 repositories were measured again at the same commits. Before 0.2.0 a third pass read 149 more findings in five repositories: 114 right, 33 debatable, 2 wrong, both fixed; no finding misread the code. The rules added in 0.1.3 (`duplicate-type`, `shared-state`, `wide-component`) went through the same check on 46 findings before release. The samples and every verdict are in [bench/audit/](bench/audit).
- The grade counts the ten rules the ranking started with, so grades stay comparable between versions; the three newer rules are reported in every scan.

Run it yourself:

```bash
node bench/run.mjs --again  # clone at the recorded commits, scan, write results/
node bench/leaderboard.mjs  # write this file
```

Your own repository:

```bash
npx unknot --score
```

# c0mpiled-15: SanFransokyo #3 — Shared project context

**Audience:** Claude Code, OpenAI Codex, and human teammates  
**Event:** Saturday, December 5, 2026 (Japan Standard Time, UTC+9)  
**Status:** Event requirements established; team product idea pending.  
**Purpose:** Persistent, tool-neutral context for a time-limited hackathon build. Read before planning or changing code. This is not a finalized product specification.

## 1. Instructions for the coding assistant

You are a coding collaborator helping a student team build a working hackathon prototype. The team will use both Claude Code and Codex in the same project. Optimize for a reliable end-to-end demo, clear technical contribution, and timely submission rather than production-scale complexity.

Read this document, the forthcoming team idea/context file, repository instructions (`CLAUDE.md`, `AGENTS.md` if present), README, and relevant existing code before implementation. The team will supply the actual idea separately. Do not treat any illustrative idea below as a chosen product. Do not invent team members, chosen technologies, completed functionality, test results, or organizer rules.

For now, understand the event and be ready to help translate the upcoming idea into a feasible implementation. Do not scaffold a speculative product or install dependencies until the team supplies the idea and requests implementation. Once implementation is requested, prefer concrete working changes and verification over lengthy theoretical explanations. Explain essential decisions in simple language suitable for undergraduate developers.

## 2. Official event context

- Event: c0mpiled-15: SanFransokyo #3, part of Transpose Japan Summit 2026.
- Host: Transpose Platform, in collaboration with Y Combinator alumni.
- Co-hosts: Digital Garage / Open Network Lab and DG Incubation.
- Venue: DG Dragon Gate, Shibuya, Tokyo (18F, Shibuya PARCO DG building).
- Date: December 5, 2026, 12:00–21:30 JST.
- Teams: minimum 2, maximum 4 members.
- Language: English; Japanese permitted within teams.
- Mandatory submissions: a 90-second demo video AND GitHub URL.
- Submission deadline: **20:30 JST on December 5, 2026**.
- Prizes: first USD 3,000; second USD 1,500; third USD 500.
- Judges include startup founders, technical leaders and investors, including YC alumni. The event focuses on solving important problems and building to a global standard.

Official schedule:

| JST | Event |
|---|---|
| 12:00 | Registration opens; team formation and development can begin |
| 14:30 | Opening, judge introductions, official team-building time |
| 19:30 | Submissions open |
| 20:30 | Submission deadline; judging and awards follow |
| 21:30 | Event ends |

Source: event page pasted by the user, including English event description and organizer announcements. Event URL: https://luma.com/tptokyo2026_c0mpiled15 . This file summarizes the supplied source; it does not independently verify live updates. Check organizer announcements for any changes.

## 3. The central challenge — non-negotiable

Official wording:

> Build an AI agent-powered software factory and use it to develop a product addressing one of the challenges outlined in Y Combinator’s Requests for Startups (RFS).
>
> Your challenge is to automate or reinvent one or more stages of the software development lifecycle listed below.

There are two connected deliverables in the project:

1. **Software Factory:** an AI-agent-powered workflow that automates or reinvents at least one stage of software development.
2. **Resulting product:** a product developed using that factory, addressing one of the listed YC RFS challenges.

Conceptual flow:

```text
Chosen YC RFS problem + product requirements
                    |
                    v
     AI-powered Software Factory
     (one or more SDLC stages)
                    |
                    v
      Resulting product or improvement
                    |
                    v
       Demonstration + evidence + GitHub
```

A factory need not generate an entire application from scratch: it might generate requirements, code, tests, patches, deployment artifacts or another meaningful development output used to build the product. The factory may be specialized for a domain; universal app generation is not required. The source does not mandate a separate UI for the factory, multiple agents, any particular framework, full autonomy, or automation of all eight stages.

An ordinary AI chatbot/product alone does not visibly address the factory requirement. Similarly, manually building a product and merely stating that Claude Code or Codex helped is a weak demonstration of the explicit factory challenge. Prefer an identifiable, repeatable workflow with real inputs, actions and outputs, demonstrably applied to the chosen product. This is an implementation recommendation, not an additional official rule. Confirm whether organizer guidance permits particular existing tooling or workflows.

Distinguish the AI used **to help our team code** (Claude Code/Codex) from the AI-powered development automation **we build and demonstrate**. They may overlap technically, but the latter must be explainable and evidenced.

## 4. Official SDLC stages

| Stage | Meaning | Possible automation (illustrative) |
|---|---|---|
| Specification and Requirements | Decide what the software must do | Convert requests into structured requirements and acceptance criteria |
| Architecture and Design | Plan software structure | Produce components, schemas, interfaces or design plans |
| Code Generation and AI Agents | Implement software | Generate or modify real source files |
| Testing and Quality Assurance (QA) | Verify functionality | Generate tests, execute them and analyze failures |
| Code Review and Security | Improve quality and safety | Review diffs, identify vulnerabilities, propose patches |
| Deployment and Infrastructure | Deliver the software | Generate deployment configs or automate build/deploy steps |
| Operations and Monitoring | Maintain running services | Analyze logs and detect issues |
| Maintenance and migration | Improve or update existing software | Generate upgrades, migrations or compatibility fixes |

Choose the stage(s) that naturally fit the actual team idea. A focused, working automation is better than eight superficial stages. A workflow with a real feedback loop (test failure -> diagnosis -> patch -> retest) can be compelling, but is optional.

## 5. Official YC Requests for Startups — Winter 2027

The event lists the following eleven themes. The descriptions and examples in this table are working interpretations, not verbatim YC explanations or approved project ideas. Validate the chosen theme against the actual RFS and organizer guidance when relevant.

| # | Official theme | Plain-language interpretation / possible product direction |
|---|---|---|
| 1 | Startups in a World with Cheap Access to Space | Products enabled by cheaper space access; satellite data tools |
| 2 | $15/hour of experts | Make expert services affordable through technology and AI-assisted work |
| 3 | American-made robots | Robotics and software supporting US manufacturing |
| 4 | LLMs That Write Well | AI that produces genuinely high-quality writing |
| 5 | Plaid for Government Benefits | Interoperability and access to fragmented benefit systems |
| 6 | Financial Services for Physical Infrastructure | Financing tools for physical projects and infrastructure |
| 7 | Vertical Foundation Models | Foundation models specialized for industries or domains |
| 8 | AI for Local Governments | AI improving municipal workflows and services |
| 9 | Data Center Supply Chain | Tools for equipment, procurement, capacity and infrastructure supply chains |
| 10 | AI for Air-gapped Environments | AI that operates within isolated networks without external internet access |
| 11 | Own your own intelligence | User or organizational control over AI, knowledge and data |

Pick one primary theme and explicitly connect the product to it. A secondary connection is fine if justified; do not force every theme into one project.

## 6. Illustrative example only — not the selected idea

Imagine a municipality needs multilingual resident-service software. A domain-specific factory takes structured municipality requirements and approved documents, generates a service application, runs validation and outputs the application with an execution report. The resulting app helps residents navigate city services. This could address AI for Local Governments.

The resident app is the product; the repeatable generation/testing workflow is the factory. Another equally valid approach may automate only testing or maintenance for a municipal product. This example is intended solely to clarify the distinction. Do not implement it unless the team explicitly chooses it.

## 7. Upcoming team idea — unresolved decisions

The next context file will provide the actual project concept. Treat that as the source of team-specific decisions, subject to the official event constraints above.

| Decision | Current status |
|---|---|
| Product name and elevator pitch | Pending |
| Primary RFS theme | Pending |
| Target users / customer and pain point | Pending |
| Core user journey | Pending |
| Factory input, automated SDLC stages, output | Pending |
| How the factory contributes to the product | Pending |
| MVP features and non-goals | Pending |
| Framework, AI model, infrastructure and data sources | Pending |
| Team size, roles and ownership | Pending (official range 2–4) |
| Repository, branches and deployment targets | Pending |
| Acceptance tests and demo scenario | Pending |

Once the idea arrives, assess its fit, identify the smallest demonstrable vertical slice, flag material gaps and propose an implementation plan with file ownership and priorities. Avoid unnecessary clarifying questions when safe, reversible assumptions can be documented. Ask before making high-impact, costly, destructive or irreversible decisions.

## 8. Suggested technical approach (not mandatory)

Use the simplest stack that matches the idea and team skills. Possible components: Python or TypeScript; FastAPI/Streamlit or React; SQLite or simple JSON fixtures; an OpenAI-compatible LLM API; pytest or the existing stack's test runner. Simple functions and structured model responses may be sufficient for orchestration. LangGraph, CrewAI or Mastra are optional, not required. Prefer established dependencies already in the repo. Do not introduce frameworks merely for buzzwords.

Typical factory workflow:

```text
Input -> validate requirements -> agent/tool action -> development artifact
      -> deterministic validation -> bounded correction (if needed) -> result/log
```

For each chosen stage define input, output, model responsibilities, deterministic tool responsibilities, failure behavior and acceptance criteria. Use structured outputs and schema validation when feasible. Distinguish agent decisions from ordinary deterministic functions. Keep provider and model configuration environment-based. Add timeouts, limited retries and explicit error states. Save useful run artifacts and actual metrics; avoid logging secrets or sensitive data.

If executing generated code, run it in an isolated, restricted workspace or sandbox with time/resource limits and no unnecessary network access or secrets. Do not execute arbitrary model-generated shell commands against a developer's machine. Treat uploaded content and model outputs as untrusted data. Require human review for unsafe or high-impact changes.

If external services are unavailable, use a clearly labeled demo fixture or replay mode, not fabricated live execution. At least one genuine factory run and working product path should be demonstrated if feasible. Never claim a test passed without running it.

## 9. Organizer-provided resources

The pasted announcement from Shisa AI offers each participant USD 50 of inference API credits, with an OpenAI-compatible interface and models including Qwen, DeepSeek, GLM, Kimi, and Japanese speech/voice models. Claim through https://platform.shisa.ai/ and check Billing after signup. The copied promotional URL contains formatting artifacts, so use the original announcement or ask the organizers for the exact claim link. Verify model IDs, base URL, credentials and credit balance in the provider documentation/dashboard rather than guessing them.

Stripe announced USD 250 in Stripe fee credits and a 50% discount on Stripe Atlas US incorporation (USD 250 value). Optional; use only if relevant. The original pasted claim link appears malformed; use the organizer's announcement.

The event Discord is used for team formation, questions and announcements. A preparation webinar was scheduled for December 3 at 17:00 JST. Its contents are not included in the source. The page references a Mastra software factory workshop as a resource, not a mandatory framework.

## 10. Claude Code + Codex collaboration protocol

Both assistants should read this same canonical context and the latest project specification. Avoid separate competing architectures. Treat the actual repository as the source of truth for implementation state, not claims in chat history.

Before editing:
- Inspect `git status`, current branch, relevant files, existing instructions and recent changes.
- Identify files assigned to the current task. Do not overwrite another assistant's or teammate's work, including uncommitted changes.
- Prefer separate branches/worktrees or disjoint file ownership for simultaneous work. Coordinate shared interfaces, schemas and dependencies before parallel changes.
- Do not reset, force-push, clean, rebase shared history, discard changes or merge unreviewed work without explicit authorization.

During work:
- Make small, reviewable changes. Preserve existing APIs unless a change is coordinated.
- Use real source files rather than placeholder implementations for core demo features.
- Keep `.env` local, provide `.env.example` with placeholders, and ensure secrets are ignored by Git.
- Run relevant tests and build/lint commands when available. Report exact commands, real results and blockers.
- Prioritize a complete vertical slice before enhancements. Avoid large refactors late in the hackathon.

At handoff, record in a shared `PROGRESS.md` or equivalent:

```markdown
## Handoff
- Task / owner / branch:
- Files changed:
- Implemented behavior:
- Commands and verification results:
- Known issues / assumptions:
- Interface changes:
- Next action:
```

Suggested shared files (create only as needed): `HACKATHON_CONTEXT.md` (this file), `PROJECT_SPEC.md` (chosen idea), `PROGRESS.md` (current progress), `CLAUDE.md` and `AGENTS.md` (short tool-specific entry instructions pointing to shared docs). Do not replace existing instruction files blindly. Update the project spec when human decisions change. Never invent progress or duplicate conflicting instructions across files.

## 11. MVP and acceptance criteria

Recommended minimum demonstrable outcome, to refine with the actual idea:

- A specific target user and problem tied to one official RFS.
- A working core product journey, not merely a mockup.
- An identifiable AI-powered SDLC workflow with observable inputs and outputs.
- Evidence that the factory developed or improved the product in a meaningful way.
- At least one repeatable demo scenario; deterministic checks where appropriate.
- Clear error handling, safe secret management, and documented limitations.
- Reproducible setup instructions and repository containing the relevant code/artifacts.

Optional improvements only after the core works: multiple agents, richer dashboard, extra integrations, deployment, user accounts, analytics, additional themes or broader generalization. No official requirement for any of these was provided.

## 12. Time management and division of work

Official deadline is 20:30 JST; aim to submit by 20:00. Suggested schedule (adjust to actual time remaining): finalize concept and interfaces early; build the factory and product in parallel where practical; integrate by around 17:30; test and stabilize by 18:30; reserve 19:00–19:45 for recording and editing; finalize submission by 20:00. Do not sacrifice the required video to add optional features.

Possible four-person split: factory/AI orchestration; backend and tests; product UI; domain data, integration and demo. For two or three people combine roles. Actual team size and assignments are unknown. Always assign a human owner for final integration and submission.

## 13. Submission and demonstration

Mandatory: 90-second demo video and GitHub URL, submitted before 20:30 JST. The supplied page does not specify submission platform, repository visibility, video hosting format, a mandatory deployment, licensing rules or detailed judging rubric. Confirm those with organizers; do not assume they are official requirements.

Recommended video structure:

| Seconds | Content |
|---|---|
| 0–15 | Real user problem and chosen YC theme |
| 15–25 | Product and factory value proposition |
| 25–55 | Factory performing real development work, show input/actions/output |
| 55–75 | Resulting product working end-to-end |
| 75–85 | Evidence of impact, limitations or scalability |
| 85–90 | Closing statement |

Show genuine execution and measured results. If using a recorded run, label it appropriately. Avoid invented performance gains, fabricated user validation, misleading progress indicators or simulated results presented as live.

README recommended content: project pitch, RFS mapping, product/factory relationship, automated SDLC stages, architecture, setup and environment variables, run/test commands, demo steps, actual outcomes, limitations, and team credits. Include generated artifacts or logs when useful and safe. Ensure GitHub access works for judges according to organizer instructions.

## 14. Likely evaluation priorities (inferred, not official rubric)

Theme fit; technical execution of the factory; working product; meaningful innovation; real-world usefulness; plausible startup value; clarity and reproducibility of the demonstration. Show how the factory saves effort or improves quality using actual evidence when possible. A narrowly scoped reliable prototype is preferable to a broad unfinished promise.

## 15. Final pre-submission checklist

- [ ] Chosen idea and RFS fit documented.
- [ ] Factory stages and product relationship clearly explained.
- [ ] Core workflow executes and produces a meaningful artifact.
- [ ] Product demo works with that artifact or factory-generated improvement.
- [ ] Tests/build run and actual results recorded.
- [ ] Limitations and simulated data clearly labeled.
- [ ] Secrets and sensitive data excluded from repository and logs.
- [ ] README has accurate setup/demo steps.
- [ ] Team integration complete; GitHub URL accessible as required.
- [ ] 90-second video recorded and checked.
- [ ] Both mandatory items submitted by 20:30 JST; confirmation checked.

## 16. Source and scope boundaries

The official event facts and theme list originate from the user's pasted event page (`Pasted text(3).txt`). Technical architecture suggestions, example ideas, collaboration conventions, acceptance criteria, inferred judging priorities and suggested schedules are advisory recommendations prepared for the team. The specific project has not yet been provided. Do not mistake an illustrative idea or proposed stack for a decision. New official announcements supersede old event details; new team instructions supersede advisory implementation choices. Preserve the core official challenge when adapting the project.

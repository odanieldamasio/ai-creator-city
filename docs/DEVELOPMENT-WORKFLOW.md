# Development workflow — Claude Code + GitHub Spec Kit

## 1. Initialize the repository

Install prerequisites (Git, Python, `uv`, Node.js LTS, pnpm, Docker) according to their official documentation.

Install Spec Kit:

```bash
uv tool install specify-cli
specify --help
```

Create the project with the Claude Code integration:

```bash
specify init ai-creator-city --integration claude
cd ai-creator-city
```

If the repository already exists and Spec Kit was initialized with another integration:

```bash
specify integration install claude
```

Check the generated integration and commands:

```bash
specify check
```

## 2. Add the context pack

Copy the contents of the context pack into the repository, preserving paths.

The root `CLAUDE.md` is loaded by Claude Code as project instructions. Keep it concise and update it when durable project conventions change.

If Spec Kit generated its own `.specify/memory/constitution.md`, merge the supplied Constitution into that file rather than blindly overwriting generated content. Preserve the selected Spec Kit templates and scripts.

## 3. Start Claude Code

```bash
claude
```

Inside Claude Code, inspect the repository and run:

```text
/init
```

Review the generated `CLAUDE.md`; do not let `/init` erase the project-specific rules. Keep the supplied project instructions and merge useful repository-specific commands.

## 4. Recommended Spec-Driven Development sequence

The current Spec Kit Claude integration exposes skills as slash commands. Use the exact installed command names shown by the integration. The core flow is:

```text
/speckit.constitution
/speckit.specify
/speckit.clarify
/speckit.plan
/speckit.checklist
/speckit.tasks
/speckit.analyze
/speckit.implement
/speckit.converge
```

The Constitution command is for establishing or updating project principles. If the Constitution was already populated, ask Claude to inspect and validate it rather than replacing it.

The `clarify`, `checklist`, and `analyze` steps are quality gates. Use them for this project because multi-company isolation, approval gates, and external integrations have meaningful risks.

## 5. First feature: SPEC 001

Recommended prompts, one phase at a time:

### A. Inspect and import context

```text
Leia @README.md, @CLAUDE.md, @.specify/memory/constitution.md e @specs/001-city-core/spec.md.
Compare esses documentos com a estrutura gerada pelo Spec Kit.
Não implemente código ainda. Aponte conflitos, arquivos ausentes e decisões ambíguas.
Preserve as decisões de produto já aprovadas.
```

### B. Constitution

```text
/speckit.constitution
```

Ask Claude to reconcile the project Constitution with the Spec Kit Constitution template and preserve all mandatory principles.

### C. Specify

```text
/speckit.specify
```

Use `specs/001-city-core/spec.md` as the source of truth. Ask Claude to inspect it, import/refine the feature specification in the active Spec Kit feature directory, and identify unresolved questions. Do not implement.

### D. Clarify

```text
/speckit.clarify
```

Resolve ambiguities. Do not allow silent assumptions about authentication, company ownership, archive/restore behavior, or pixel-art layout persistence.

### E. Plan

```text
/speckit.plan
```

Ask for a technical plan for SPEC 001 only. Keep AI agents, video generation, and social publishing out of scope.

### F. Checklist

```text
/speckit.checklist
```

Generate and review requirement-quality checklists, including authorization, tenant isolation, accessibility, empty/error/loading states, and lifecycle transitions.

### G. Tasks

```text
/speckit.tasks
```

Generate small, ordered, testable tasks from the approved plan. Include tests and documentation tasks.

### H. Analyze

```text
/speckit.analyze
```

Resolve contradictions between Constitution, spec, plan, data model, contracts, and tasks before coding.

### I. Implement in controlled batches

```text
/speckit.implement
```

Do not ask Claude to implement the entire roadmap at once. Implement a small task group, review the diff, run tests, then continue.

### J. Converge

```text
/speckit.converge
```

Assess implementation against the artifacts, identify missing work, and do not mark incomplete acceptance criteria as done.

## 6. Implementation guardrails

Before each implementation batch, ask Claude to:
- State which task IDs it will implement.
- List expected files/modules to change.
- Identify risks and dependencies.
- Confirm that the task belongs to the active spec.
- Stop and ask if the plan requires a change to locked architecture or product decisions.

After each batch, require:
- Tests run and their actual results.
- Typecheck/lint/build results where relevant.
- Summary of changed files.
- Any incomplete acceptance criteria.
- Updated tasks and documentation.

## 7. Suggested Git workflow

```bash
git status
git switch -c feat/001-city-core-foundation
git add .
git commit -m "docs: add AI Creator City project specifications"
```

Commit coherent increments. Do not commit secrets, `.env` files, generated credentials, or large untracked media assets.

## 8. Official references

- Spec Kit: https://github.github.com/spec-kit/
- Spec Kit Claude integration: https://github.github.com/spec-kit/integrations/claude.html
- Spec Kit Agentic SDD: https://github.github.com/spec-kit/reference/agentic-sdd.html
- Claude Code overview: https://code.claude.com/docs/en/overview
- Claude Code project instructions: https://code.claude.com/docs/en/memory

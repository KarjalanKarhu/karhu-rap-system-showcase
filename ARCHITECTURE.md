# Architecture overview

The following is a conceptual view of the project, not a release of internal implementation details.

```mermaid
flowchart TD
  A[Author brief and project context] --> B[Versioned editor and candidate generation]
  B --> C[Creative and linguistic review]
  C --> D[Logical consistency and canon review]
  D --> E[Human artistic evaluation]
  E --> F[Accepted revision or new iteration]
  E --> G[Experimental benchmark record]
```

| Layer | Responsibility | Current status |
|---|---|---|
| Author workspace | Preserve originals, revisions, locks and author decisions | Local editor implemented |
| Generation interface | Propose edits against an explicit context | Development branch; live integration pending |
| Creative review | Rhyme, flow and editorial criticism | Documented agent protocol and synthetic trials |
| Logical review | Distinguish linguistic problems from creative choices | Logic Inspector v0.1 merged |
| Canon review | Track continuity and protected text | Lore Guardian v0.1.1 merged |
| Phonetic and vocabulary tools | Support Russian stress, syllables and rhyme research | R&D; public validation pending |
| Benchmark layer | Compare controlled tasks and retain human judgments | Experimental protocol; cross-model validation pending |

The local editor is built with Python, FastAPI and SQLite. A proposed model adapter would connect to an external provider only with explicit configuration and author approval of transmitted context. The published architecture does not imply that all components already run together as a fully automated pipeline.

## Design principles

- Separate deterministic software checks from model judgments and human artistic decisions.
- Preserve source text and explicit author locks.
- Treat creative quality as multidimensional rather than a single rhyme score.
- Compare model performance under documented, repeatable conditions.
- Keep unpublished creative material and proprietary implementations out of public test artifacts.

# 22 — Design guidelines (M01 aurora direction)

Status: proposed visual reference for foundation UI. Typography scale and exact dimensions remain open for a later design pass. Treat any mockup as color and atmosphere only.

## Direction: Aurora
- Short headers and auth/landing chrome may use soft aurora atmosphere: deep night navy with muted teal/cyan and cool violet washes (no neon glow stacks).
- Working surfaces (lists, forms, drawers, portals) stay dark, calm and readable — prioritize contrast for dense booking work over decorative effects.
- Accent is restrained: one cool aurora accent for focus/primary actions; status uses distinct hues plus text labels (not color alone).

## Layout & density
- Compact rows and compact cards for agency and portal working views.
- Cards only when they contain an interaction or a clear discrete unit (invite, publication, membership). Avoid card chrome in heroes.
- One job per section: one headline, one short supporting line when needed.
- Swedish UI labels; English route and code identifiers.

## Tokens (CSS variables)
| Token | Role |
|---|---|
| `--bg-deep` | App shell / night base |
| `--bg-surface` | Working panels |
| `--bg-elevated` | Compact cards / inputs |
| `--border-subtle` | Hairline separators |
| `--text-primary` / `--text-muted` | Readable hierarchy |
| `--accent` | Primary actions / focus |
| `--aurora-a` / `--aurora-b` | Header atmosphere washes only |
| `--danger` / `--success` / `--warning` | Status with text |

## Avoid
Default AI-layout clusters: purple-on-white gradients, warm cream + terracotta serif landing, broadsheet dense columns, emoji decoration, multi-layer neon glow, oversized pill clusters.

## Accessibility
Keyboard focus visible, contrast on working surfaces WCAG AA target, loading/empty/error states with text. Synthetic demo data must be labeled as demo.

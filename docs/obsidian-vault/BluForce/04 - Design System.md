---
title: Design System
tags: [bluforce, design, ui, tokens, a11y]
source: BLUFORCE-project.zip (design export; *.dc.html artboards + canvas.json)
---

# 04 — Design System

Back to [[00 - Index (Read First)]] · Screen ids: [[05 - Screen ID Scheme]]

**Source of truth:** `C:\Users\Sisa\Downloads\BLUFORCE-project.zip` (137 files). Mobile and admin screens must match the design **1:1**. In code: `apps/mobile/src/design/tokens.ts`, `kit.tsx`.

## Colors
| Name | Hex | Use |
|---|---|---|
| Night | `#0A1128` | Text, dark UI, primary button bg |
| Force Blue | `#1A2E94` | Brand, links (hover `#14258A`) |
| Volt | `#D7FF3A` | Primary action **on dark only — never on white** |
| Chalk | `#F2F3EE` | App background |
| Cream | `#F6F0E2` | Logo bg, warm surfaces |
| Slate | `#586074` | Secondary text |
| Go | `#14A44D` | Success |
| Caution | `#FFB020` | Warning |
| Stop | `#D7373F` | Error / destructive |
Borders `#E6E8E0` / `#EEF0E8`. Skeleton gradient `#E9EBE3 → #F5F6F1`.

## Typography
- **Bricolage Grotesque** — display/titles, tracking −0.03em.
- **Manrope** — UI text.

| Style | Spec |
|---|---|
| Display XL | 800, 32–40px |
| Title | 700, 22/28 |
| Subtitle | Manrope 800, 17/24 |
| Body | 500, 15/24 |
| Caption | 600, 13/18 |
| OVERLINE | 800, 11/14, +0.12em, uppercase |

## Shape, spacing, elevation, icons
- Radius: input 12–16 · tile 18 · card 24 (28 panels) · pill 999.
- Spacing scale: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 48.
- Elevation: e0 flat · e1 card · e2 nav.
- Icons: 24px grid, 2px stroke, round caps.

## Buttons
Pill, min-height **52**, Manrope 800 15. Primary = Night bg / white text. Pressed = scale .97 (90 ms). Disabled = `#E1E3DA` / `#6B7286`. Loading spinner uses a Volt arc.

## Layout (mobile 390×844)
Side margin 20 · section gap 28 · card gap 12–16 · bottom padding 112 + safe-area (floating nav island 70 high, inset 16) · min touch target 44×44 · scales 360–430 · under 375: Display XL → 32 and tiles go 3-up. Admin web ≥1280; sidebar stacks <900.

## Motion
Nav island hides/shows 200 ms on scroll direction · search orb → Smart search morph 320 ms · bottom sheet 280 ms spring .9 · **reduce-motion = cross-fade only**.

## Accessibility
Text contrast ≥ 4.5:1 · dynamic type up to 130% (never truncate prices) · labels on icon buttons and status · English + Filipino strings.

## Every screen ships 4 states
1. **Loading** — skeleton matching the layout (never a full-screen spinner)
2. **Empty** — plain reason + one next action
3. **Error** — what happened, what's safe, Retry, keep user input
4. **Offline** — cached data + banner; queue chat messages

## Themes
Customer app = light. Pro app = dark theme (switching Customer ↔ Pro swaps route group and theme). Customer dark mode = Phase 2.

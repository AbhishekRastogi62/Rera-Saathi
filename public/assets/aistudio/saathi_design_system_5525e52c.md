---
name: "Saathi — RERA Saathi"
description: "Calm, trustworthy, Apple-inspired iOS design system for Saathi, an Indian property verification companion."
---

## Overview

Saathi by RERA Saathi is a trusted property checker for Indian home buyers ("Check before you pay."). The interface feels like a calm private advisor that protects your money—inspired by Apple Wallet and Apple Health, with very large airy titles, generous white space, one idea per card, gentle depth, and zero clutter. Ninety percent of every screen is warm off-white and crisp white; colour is used gently through soft sage green, blush pink, and deep olive.

## Colors

The palette is anchored in warm off-white (`#F4F3EE`) and pure white (`#FFFFFF`) surfaces, paired with Deep Olive (`#3E4A3D`) for authoritative typography and primary actions, Sage (`#9AA68E`) for rings, highlights, and selected states, and Blush (`#EFD3CE`) for one soft highlight notice per screen. Statuses appear exclusively as soft tinted pills with high-contrast text.

```yaml
colors:
  background: "#F4F3EE"
  surface: "#FFFFFF"
  surface-soft: "#EAE7DC"
  primary-sage: "#9AA68E"
  sage-tint: "#E9F5DA"
  on-sage: "#151E0E"
  on-sage-tint: "#293322"
  deep-olive: "#3E4A3D"
  on-deep-olive: "#FFFFFF"
  blush: "#EFD3CE"
  blush-tint: "#FFEDEA"
  on-blush: "#3D2C29"
  on-surface: "#2B2F2A"
  on-surface-secondary: "#5E5F5B"
  on-surface-muted: "#7A7D76"
  outline-soft: "#DDDAD0"
  safe: "#5E7A5A"
  safe-tint: "#E6EFE4"
  on-safe-tint: "#1D361C"
  check: "#C9A15B"
  check-tint: "#FAF1E1"
  on-check-tint: "#422C00"
  risky: "#B5655F"
  risky-tint: "#F9E9E7"
  on-risky-tint: "#581C1A"
```

## Typography

A three-family typographic system balances calm editorial warmth with crisp bilingual clarity: **Manrope** for airy Light greetings, Bold page titles, SemiBold card titles, and large Trust Seal numbers; **Plus Jakarta Sans** for comfortable body copy and wide-tracked uppercase micro-labels; and **Noto Sans Devanagari** for seamless Hindi copy.

Icons use inline `<svg>` elements with `stroke="currentColor"`, `stroke-width="1.5"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, and `fill="none"` to achieve an Apple-grade thin-line aesthetic. Do not load or use Material Symbols.

```yaml
typography:
  display-hero:
    fontFamily: "Manrope"
    fontSize: 40px
    fontWeight: 300
    lineHeight: 44px
    letterSpacing: -1.2px
  display-hero-mobile:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 300
    lineHeight: 36px
    letterSpacing: -0.8px
  score-lg:
    fontFamily: "Manrope"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -1px
  score-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.8px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.6px
  title-md:
    fontFamily: "Manrope"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.3px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  hindi-md:
    fontFamily: "Noto Sans Devanagari"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 1.4px
  label-xs:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 12px
    letterSpacing: 1.6px
```

## Layout & Spacing

Mobile-first iOS layout (390px frame) with generous 24px horizontal page margins, 32px vertical rhythm between major sections, and 24px internal padding inside cards. Maximum 4 primary elements visible per screen so every view breathes. Top bar has no background; content scrolls cleanly beneath a soft top fade and above a floating, unboxed, frosted bottom navigation bar.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
```

## Elevation & Depth

No hard borders on cards. Depth is achieved through tonal contrast (white `#FFFFFF` and soft `#EAE7DC` cards resting on warm off-white `#F4F3EE`) paired with very soft, wide ambient shadows (`0 12px 32px -8px rgba(43, 47, 42, 0.06)`). The floating bottom bar uses subtle frosted translucency (`rgba(244, 243, 238, 0.85)` with `backdrop-filter: blur(18px)`), while the raised circular Scan button sits cleanly above it in Deep Olive (`#3E4A3D`).

## Shapes

Generous, friendly Apple-style corner radii: 24px (`xl`) on all cards, 16px (`lg`) on nested tiles and inputs, and full pill (`9999px`) on buttons, status pills, and the Trust Seal.

```yaml
rounded:
  sm: 8px
  DEFAULT: 16px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Calm, deliberate transitions that honour reduced motion. Interactive press states respond swiftly while surfaces settle smoothly without bounce.

```yaml
motion:
  press:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  settle:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Calm, plain-spoken, and reassuring—like a knowledgeable private advisor sitting across the table. Sentence case for titles and buttons; uppercase with wide tracking exclusively for 10px–11px metadata labels. Bilingual support in English and Hindi (`Noto Sans Devanagari`) with tabular numerals for all RERA IDs, dates, and Trust Seal scores.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

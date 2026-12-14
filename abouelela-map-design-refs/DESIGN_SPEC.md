# ABOUELELA MAP — Visual Design Specification (Strict UI Contract)

## Core Aesthetic Direction
Gaming Premium Dark UI combining Obsidian Black, Deep Dark Violet, Electric Purple glows, and Championship Gold highlights.
DO NOT generate generic flat gray boxes or standard business-app lists. Use `expo-linear-gradient` and `react-native-svg` for gradients, circular rings, glowing borders, and layered depth.

## Color Tokens
- Background Primary: `#09090F` (Obsidian Black)
- Background Gradient Top/Bottom: `['#16102B', '#09090F']`
- Card Surface: `#141222` (Deep Dark Violet) with 1px border `#2A2444`
- Highlight Card Gradient: `['#7C3AED', '#4C1D95']`
- Primary Accent: `#7C3AED` (Electric Purple) / Glow `#9333EA`
- Secondary Accent: `#F59E0B` (Championship Gold) / Highlight `#FBBF24`
- Text Primary: `#F8FAFC`
- Text Secondary: `#94A3B8`
- Live / Danger: `#EF4444` | Success / Win: `#10B981`

## Reference-to-Screen Mapping (Must Match Visually)
1. **Hero Details (`02-hero-guide-fredrinn.jpg` + `05-hero-rating-ring-gatotkaca.jpg` + `08-hero-showcase-purple-alyssa.jpg`)**
   - Full-bleed top hero banner fading smoothly via `LinearGradient` into `#09090F`.
   - Bold Hero Title + Role/Lane pill badges below.
   - SVG Circular Rating Ring (like Gatotkaca `9.2 Rating`) showing overall meta score + compact stat bars.
   - **Build Section**: 6 circular item slots (56px, gold/purple glowing border) + 2 Spare Items slots.
   - **Emblem & Talents Row**: Circular emblem badge + 3 talent slots.
   - **Skill Upgrade Priority**: Horizontal row of circular skill icons connected by `→` arrows (`ULT → S1 → S2`).
   - **Battle Spells** + **Countered By** row of circular hero portraits.

2. **Counter Heroes Screen (`03-hero-counter-layla.jpg`)**
   - Selected target hero dark header card with bold Gold badge (`HERO COUNTER` / `كاونتر البطل`) and hero name.
   - Row/Grid of Counter Hero cards featuring circular hero portrait, Role Icon badge on top, Effectiveness percentage bar, and expandable "Why it counters / Key Skills / Counter Items / Mistakes to Avoid".

3. **Items & Equipment Guide (`04-items-grid-magic.jpg`)**
   - Top category tab strip (`Attack`, `Magic`, `Defense`, `Movement`, `Jungle/Roam`) with active gradient highlight.
   - **2-Column Item Grid**: Each tile has a circular glowing item icon (52px) on the start side with a dark gold-text **Price Pill** (`2000`) overlapping the bottom edge of the circle, and on the opposite side: Bold Item Name + concise 2-line blue/purple passive summary (`Reduce Magic Defense`).

4. **Home, Profile, Rewards & Rankings (`06-gaming-purple-gold-lysto.jpg` + `09-esports-home-matches.jpg` + `10-profile-stream-dashboard.jpg` + `12-rewards-season-pass-arc8.jpg` + `14-esports-stats-cards.jpg`)**
   - Home: Top search bar + Featured banner card + 3-column compact KPI stat cards + horizontal scroll sections + glowing center primary action button in the bottom tab bar.
   - Profile & Analytics: Purple highlight banner card + 2x2 dark bordered KPI grid (`#2A2444` border) + SVG bar/progress chart.
   - Rewards / Wallet: Gold Coins pill & XP progress bar in header + vertical Season/Level progression track with gold milestone nodes (`Collect` CTA).

5. **Tournaments, Matches & Standings (`01-playoffs-bracket-m3.jpg` + `07-tournament-tracker-arma.jpg` + `11-standings-groups-table.png`)**
   - Clean obsidian match cards with team badges, `VS` / score (`2 - 1`), `LIVE` red pill, and hero pick strip.
   - Group Standings table (`# | Team | W | L | PTS`) with crisp typography and dark alternating rows.

6. **Independent Web Admin Dashboard (`13-web-admin-dashboard-bracket.jpg`)**
   - Next.js dark navy/obsidian admin layout: Left icon/text sidebar, top header with purple `+ CREATE` CTA button, clean tabular CRUD views, and bracket/version management tabs.

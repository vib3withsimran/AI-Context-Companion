# Context Companion — Campaign Visual & Motion Style Guide

Master Reference Composition: `CinematicMotionTest` (`promo-video/src/cinematic/CinematicMotionTest.tsx`)  
Resolution & Frame Rate: **`1920×1080 @ 60 fps`**  
Shared Design System Root: **`promo-video/src/cinematic/`**

Every future Context Companion feature video **must** import these shared components (`CinematicStage`, `CinematicGlassPopup`, `CinematicCursor`, `CinematicCards`, `tokens.ts`) rather than recreating environments, glass surfaces, or spring configs independently.

---

## 1. Color Palette & Materials (`src/cinematic/tokens.ts`)

| Token | Value | Usage |
|---|---|---|
| `envBase` | `#05080e` | Deep botanical backdrop base |
| `envMid` | `#09131c` | Mid-canvas radial depth gradient |
| `skyBeamBlue` | `rgba(147, 197, 253, 0.16)` | Top-left directional skylight |
| `skyBeamTeal` | `rgba(94, 234, 212, 0.11)` | Ambient upper-right atmospheric fill |
| `skyBeamLavender` | `rgba(167, 139, 250, 0.10)` | Lower-center subtle glow |
| `foliageFarA/B` | `#0b1b22` / `#0e2229` | Far background blurred ferns (`0.22x` parallax) |
| `foliageMidA/B/C` | `#0d2428` / `#0a1c20` / `#0c2227` | Midground rim-lit foliage (`0.55x` parallax) |
| `foliageBokehA/B` | `#061216` / `#071317` | Shallow-DOF foreground leaves (`1.35x` parallax, `blur(10px)`) |
| `iridescentBorder` | `linear-gradient(135deg, rgba(196, 181, 253, 0.42), rgba(147, 197, 253, 0.28) 45%, rgba(94, 234, 212, 0.38))` | `1.5 px` popup outer rim |
| `glassSurface` | `linear-gradient(165deg, rgba(16, 22, 36, 0.86), rgba(10, 14, 24, 0.90))` | Frosted popup body (`blur(28px) saturate(165%)`) |
| `accentLavender` | `#a78bfa` / `#ddd6fe` | Active presets, weekly bar, subtle highlights |
| `accentBlue` | `#93c5fd` | Reset countdowns, All Assistants bars |
| `accentTeal` | `#5eead4` / `#99f6e4` | `100% Free` pill, session bar, click ripples |

---

## 2. Typography & Scale (`src/cinematic/tokens.ts`)
- **Font Family**: `'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`
- **Popup Dimensions**: `380 × 580 px`, outer corner radius `24 px`, inner radius `22.5 px`, tab pill radius `16 px`, button radius `12 px`.
- **Base Popup Scale**: Enters from `0.84` -> `1.28` at rest, pushing up to `~1.48` on hero close-ups.

---

## 3. Spring Physics & Timing (`CAMPAIGN_SPRINGS`, 60 fps)

| Spring | Config (`mass / damping / stiffness`) | Purpose |
|---|---|---|
| `popupElastic` | `{ mass: 0.9, damping: 13, stiffness: 145 }` | Elastic entrance with controlled overshoot |
| `cameraPush` | `{ mass: 1.0, damping: 20, stiffness: 105 }` | Smooth push toward interactive tab |
| `cameraReveal` | `{ mass: 1.1, damping: 22, stiffness: 100 }` | Pull-back to reveal full feature view |
| `cameraHero` | `{ mass: 1.15, damping: 22, stiffness: 92 }` | Controlled final hero angle (`rotateX/Y`) |
| `cursorMove` | `{ mass: 0.85, damping: 16, stiffness: 140 }` | Pointer glide after anticipation pullback |
| `clickElastic` | `{ mass: 0.65, damping: 10, stiffness: 260 }` | Button squash-and-stretch (`1.07x / 0.89y`) + ripple |
| `cardReveal` | `{ mass: 0.9, damping: 15, stiffness: 155 }` | Staggered card entrances (`+12f` offset) |

### Standard 6-Second Beat Structure (`360 frames @ 60 fps`)
- **0.0–1.5 s (`0–90f`)**: Botanical parallax + elastic 3D popup entrance.
- **1.5–3.0 s (`90–180f`)**: Camera push to target tab, cursor anticipation (`10f`), glide, and squash/illuminate click.
- **3.0–4.5 s (`180–270f`)**: Coordinated tab transition with staggered card springs and eased bar fills (`Easing.out(Easing.cubic)`).
- **4.5–6.0 s (`270–360f`)**: Hero perspective close-up + specular reflection sweep + clean final hold.

---

## 4. Shared Component Usage

1. **`CinematicStage`** (`CinematicStage.tsx`): Wraps `BotanicalEnvironment`, camera transform container (`cameraX`, `cameraY`, `cameraScale`), and `ForegroundBotanicalBokeh`.
2. **`CinematicGlassPopup`** (`CinematicGlassPopup.tsx`): Renders the exact `380×580` frosted iridescent shell, animated specular sweep (`specularPos`), real Context Companion header (`apple-icon.png`, `v1.3.0`, `100% Free`), 4-tab pill bar (`activeTab`, `glowTab`, `squashTab`), and footer (`♥ Support`, `GitHub ↗`).
3. **`CinematicCursor`** (`CinematicCursor.tsx`): Passed into `CinematicGlassPopup`'s `overlay` prop so pointer coordinates stay locked to the `380×580` popup coordinate system.
4. **`CinematicCards`** (`CinematicCards.tsx`): Isolated UI cards (`ImprovePreviewCard`, `ClaudeUsageRadarCard`, `AllAssistantsCard`) using demo fixtures only.

---

## 5. Asset Dependencies & Visual Rules
- **Logo**: `promo-video/public/apple-icon.png` (copied from `landing/public/apple-icon.png`, MIT project asset).
- **No external video/AI imagery**: All botanical layers, mist, and lighting are deterministic procedural SVG/CSS.
- **Product accuracy**: Preserve real Context Companion branding (`100% Free`, `v1.3.0`), never invent features, never show real chats/API keys, and never use linear robotic camera movement or fade-only transitions.

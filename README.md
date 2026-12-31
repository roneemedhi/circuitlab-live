# CircuitLab Live

Practice real circuit maths with an interactive diagram, LED resistor calculator and instant feedback.

**Live Interactive Demo: [Launch App](https://circuitlab.productbyronee.me)**

**Full Executive Portfolio: [productbyronee.me](https://productbyronee.me)**

## Overview

Free interactive circuit practice with series/parallel maths, LED resistor sizing, live diagram and quiz. It is an original free local-first web app inspired by a general feature category, not a clone and not affiliated with any site mentioned in the source catalogue. No payment, no server account and no password. Optional profile is stored only in the browser.

## Audience

Students, makers and interview candidates who want quick, visual electronics practice.

## Key Capabilities

- Series and parallel resistance, current and power
- LED resistor sizing
- Live circuit diagram with a decorative 3D bench view (battery, wires, bulb, switch) whose glow and electron flow follow the calculated current; the accessible 2D diagram and readouts remain the source of truth, with flat static fallbacks for reduced motion, touch, small screens and low-power devices
- Explorable 3D walkthrough: drag to orbit, scroll or pinch to zoom, Shift-drag to pan, W A S D or arrow keys to move along the wire through Battery, R1, R2, Bulb, Switch and Rails stations, with a guided tour, minimap, progress and live info panel synced to the calculator values and series/parallel topology. Procedural Canvas, no CDN or library, with still reduced-motion and low-power modes and a no-JavaScript station guide
- Full-range edge-case simulation: every field accepts 0 to 1,000,000 (voltage also negative), with one-tap presets and illustrated states in the bench, 2D diagram and 3D walkthrough for off, open circuit, dim, normal, bright, reverse polarity, overheating with smoke, short circuit and fuse-burst at high voltage or current, using stated demo ratings (2 A fuse, about 2 W per resistor, insulation arcs at 10,000 V) and engineering notation for extreme values. Values beyond the limit are clamped and explained; negative resistance and LED edge cases are named, never silently accepted. Safe simulation only, with a clear never-try-this warning
- Instant quiz prompts
- Local-only profile, themes and responsive layout

## Tech Stack

Plain HTML, CSS and JavaScript ES modules. No framework, CDN, external fonts, backend, tracker or payment. Pure logic in `logic.js` is unit-tested with Node's built-in test runner.

## Quickstart

```bash
python3 -m http.server 8000
# open http://localhost:8000
npm test
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Keep the app original and free, with no secrets, personal data or copied assets.

## Licence

MIT. See [LICENSE](LICENSE).

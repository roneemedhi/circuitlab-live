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

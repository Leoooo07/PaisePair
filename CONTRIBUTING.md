# Contributing to PaisePair

## Make a first contribution

**Try the sample.** [Download PaisePair.html](https://github.com/hemantlabs/PaisePair/releases/latest/download/PaisePair.html) and check the matched total and the three Banyan records under Review. [Share feedback](https://github.com/hemantlabs/PaisePair/issues/new?template=feedback.yml) if a step is confusing or the figures differ. You can help without writing code.

**Worked example.** [Search with repeated spaces](https://github.com/hemantlabs/PaisePair/issues/1) is resolved. Read its reproduction steps alongside the regression tests in `test.cjs`. Check [open issues](https://github.com/hemantlabs/PaisePair/issues) and [pull requests](https://github.com/hemantlabs/PaisePair/pulls) for current work before starting.

1. Fork the repository and create a branch from `main` in your fork.
2. Open `PaisePair.html` locally to reproduce the behaviour. For code changes, add a focused case to `test.cjs` and run `node --test test.cjs` with Node.js 24 or newer.
3. Open a pull request against `hemantlabs/PaisePair` on `main`. Link the issue and show how to check the result with fictional data. Documentation corrections can include a manual check instead.

## Report a problem

Report a mismatch with the smallest fictional example that reproduces the problem. Include the two CSV tables, the date window, the expected result and what you saw. Mention your browser or Node.js version.

GitHub issues, pull requests and commit history are public. Never include invoices, bank exports, payment references, tax IDs or screenshots from real accounts. Invent new data for the example.

## Project checks

Keep the shared matching engine in the script with the ID `engine` inside `PaisePair.html`. Both the browser and CLI use it. Verify that every source record appears exactly once and no payment is assigned twice.

For interface changes, check sample totals, filters, both example downloads, import, filtered and full exports and reset. Keep the page usable offline without package installation, analytics or persistent storage.

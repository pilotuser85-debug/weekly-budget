# Weekly Budget
Weekly budgeting app for Windows. Build: npm install, then npx electron-builder --win dir, then compile installer.nsi with NSIS.

Before building, run `python3 tools/fetch_font.py` once. It downloads the Satoshi font into `fonts/`, which is packaged into the app but kept out of this repository because of the font's license.

Checks: `python3 tests/run.py` (needs Node, `pip install playwright` and `playwright install chromium`). The test data is made up. Run it before every release.

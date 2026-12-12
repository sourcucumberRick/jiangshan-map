#!/usr/bin/env python3
"""Render a clean, print-ready map figure from the local Jiangshan Atlas.

This is the batch companion to the in-app "Export" dialog. It drives a local
copy of the atlas in headless Chrome, selects a year and layers through the
`?export=1` plate, waits for the borders/terrain to settle, and writes a PNG.

Examples
--------
    python scripts/export_figure.py --year -108 --layers polities,provinces,terrain \
        --lang en --width 2400 --height 1600 --out exports/western-han-108bce.png

    # Use the same canvas compositor as the dialog's "Download PNG" button:
    python scripts/export_figure.py --year -108 --method canvas --out exports/han-108bce.png

Requirements: Python 3.9+, Google Chrome/Chromium, and Selenium
(`pip install selenium`; Selenium Manager resolves the matching driver).
"""
from __future__ import annotations

import argparse
import base64
import functools
import http.server
import os
import struct
import sys
import threading
import time
import urllib.parse
import zlib
from pathlib import Path


DEFAULT_LAYERS = "polities,provinces,terrain"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def repo_root() -> Path:
    env = os.environ.get("JIANGSHAN_REPO_ROOT")
    if env:
        root = Path(env).resolve()
    else:
        root = Path(__file__).resolve().parent.parent
    if not (root / "index.html").is_file() or not (root / "js" / "app.js").is_file():
        raise SystemExit(f"Not a jiangshan-map checkout: {root}")
    return root


def start_server(root: Path) -> tuple[http.server.ThreadingHTTPServer, str]:
    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):  # noqa: D401 - silence per-request logs
            pass

    handler = functools.partial(QuietHandler, directory=str(root))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, name="atlas-http", daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}/"


def build_url(base: str, args: argparse.Namespace) -> str:
    query = {
        "export": "1",
        "year": str(args.year),
        "lang": args.lang,
        "layers": args.layers,
        "chrome": "0",
    }
    if args.title:
        query["title"] = args.title
    if args.subtitle:
        query["subtitle"] = args.subtitle
    if args.bbox:
        query["bbox"] = args.bbox
    if args.only_main:
        query["onlyMain"] = "1"
    if args.hide_hydro_labels:
        query["hydroLabels"] = "0"
    if args.no_capitals:
        query["capitals"] = "0"
    if args.scale and args.scale != 2:
        query["scale"] = str(args.scale)
    return base.rstrip("/") + "/?" + urllib.parse.urlencode(query, safe=",")


def png_size(data: bytes) -> tuple[int, int]:
    if len(data) < 24 or data[:8] != PNG_SIGNATURE:
        raise SystemExit("Output is not a PNG.")
    return struct.unpack(">II", data[16:24])


def png_is_blank(data: bytes) -> bool:
    """Cheap non-blank check without Pillow: sample decompressed IDAT bytes."""
    pos = 8
    idat = []
    width = height = 0
    while pos + 8 <= len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height = struct.unpack(">II", chunk[:8])
        elif ctype == b"IDAT":
            idat.append(chunk)
        elif ctype == b"IEND":
            break
    if not idat or width < 800 or height < 500:
        return True
    try:
        raw = zlib.decompress(b"".join(idat))
    except zlib.error:
        return False
    # Skip the filter byte at the start of each row.
    step = max(1, len(raw) // 5000)
    sample = raw[::step]
    varied = sum(1 for b in sample if b not in (0, 255))
    return varied / max(1, len(sample)) < 0.03


def wait_for_page(driver, timeout: float) -> None:
    driver.set_script_timeout(timeout + 30)
    ready = driver.execute_async_script(
        """
        const done = arguments[0];
        const started = Date.now();
        (function poll() {
          const plate = document.querySelector('#atlas-export-overlay');
          if (window.__atlasExportReady && plate) {
            Promise.resolve(document.fonts && document.fonts.ready)
              .then(() => setTimeout(() => done(true), 700));
            return;
          }
          if (Date.now() - started > %d) return done(false);
          setTimeout(poll, 100);
        })();
        """
        % int(timeout * 1000)
    )
    if not ready:
        raise SystemExit(
            "The export plate did not become ready. Check that the year/layers "
            "are valid and that the local server is serving the repository."
        )
    # The 4 MB relief raster can still be decoding after the plate is laid out.
    driver.execute_async_script(
        """
        const done = arguments[0];
        const img = document.getElementById('terrain-relief-img');
        const started = Date.now();
        (function check() {
          if (!img || (img.complete && img.naturalWidth > 0)) return done(true);
          if (Date.now() - started > 20000) return done(false);
          setTimeout(check, 100);
        })();
        """
    )
    time.sleep(0.4)


def launch_driver(css_width: int, css_height: int, scale: float, timeout: float):
    try:
        from selenium import webdriver
        from selenium.webdriver.chrome.options import Options
    except ImportError as exc:  # pragma: no cover - CLI guidance
        raise SystemExit(
            "Selenium is required for export_figure.py.\n"
            "  pip install selenium\n"
            "The script uses Selenium Manager to find Chrome and its driver."
        ) from exc

    opts = Options()
    opts.set_capability("pageLoadStrategy", "eager")
    for flag in (
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--hide-scrollbars",
        "--disable-extensions",
        "--disable-background-networking",
        "--mute-audio",
        "--no-first-run",
        "--disable-default-apps",
    ):
        opts.add_argument(flag)
    driver = webdriver.Chrome(options=opts)
    driver.set_page_load_timeout(timeout + 30)
    # Exact CSS viewport; deviceScaleFactor gives the final pixel dimensions.
    driver.execute_cdp_cmd(
        "Emulation.setDeviceMetricsOverride",
        {
            "width": int(css_width),
            "height": int(css_height),
            "deviceScaleFactor": float(scale),
            "mobile": False,
        },
    )
    return driver


def render(args: argparse.Namespace) -> Path:
    root = repo_root()
    out = Path(args.out).expanduser().resolve()
    out.parent.mkdir(parents=True, exist_ok=True)

    scale = float(args.scale)
    if scale <= 0:
        raise SystemExit("--scale must be positive.")
    css_width = int(round(args.width / scale))
    css_height = int(round(args.height / scale))
    if css_width < 320 or css_height < 240:
        raise SystemExit("Output is too small; use at least 640x480.")

    server = None
    driver = None
    try:
        if args.url:
            base = args.url
        else:
            server, base = start_server(root)
        url = build_url(base, args)
        print(f"URL: {url}")
        print(f"Rendering {args.width}x{args.height} ({css_width}x{css_height} CSS @ {scale:g}x)…")

        driver = launch_driver(css_width, css_height, scale, args.timeout)
        driver.get(url)
        wait_for_page(driver, args.timeout)
        driver.execute_script("window.scrollTo(0, 0);")

        if args.method == "canvas":
            data_url = driver.execute_async_script(
                """
                const done = arguments[0];
                window.__atlasExportPng(%f)
                  .then((v) => done(v))
                  .catch((e) => done('ERR:' + e));
                """
                % scale
            )
            if not isinstance(data_url, str) or not data_url.startswith("data:image/png;base64,"):
                raise SystemExit(f"Canvas export failed: {str(data_url)[:400]}")
            data = base64.b64decode(data_url.split(",", 1)[1])
            out.write_bytes(data)
        else:
            png = driver.get_screenshot_as_png()
            out.write_bytes(png)

        data = out.read_bytes()
        width, height = png_size(data)
        if (width, height) != (args.width, args.height):
            print(
                f"Warning: requested {args.width}x{args.height}, got {width}x{height}. "
                "Adjust --scale/--width or the browser's viewport.",
                file=sys.stderr,
            )
        if png_is_blank(data):
            raise SystemExit(f"Rendered image looks blank: {out}")
        print(f"Wrote {out} ({width}x{height}, {len(data):,} bytes)")
        return out
    finally:
        if driver is not None:
            try:
                driver.quit()
            except Exception:
                pass
        if server is not None:
            server.shutdown()
            server.server_close()


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Render a clean PNG figure from a local jiangshan-map checkout."
    )
    parser.add_argument("--year", type=int, required=True, help="Year; negative for BCE, e.g. -108")
    parser.add_argument(
        "--layers",
        default=DEFAULT_LAYERS,
        help=(
            "Comma-separated layer keys: polities, prefectures, settlements, corridors, "
            "milestones, terrain, provinces, provinceNames "
            f"(default: {DEFAULT_LAYERS})"
        ),
    )
    parser.add_argument("--lang", choices=["en", "zh", "zh-tw"], default="en")
    parser.add_argument("--width", type=int, default=2400, help="Output PNG width in pixels")
    parser.add_argument("--height", type=int, default=1600, help="Output PNG height in pixels")
    parser.add_argument(
        "--scale",
        type=float,
        default=2.0,
        help="Device pixel ratio; CSS viewport is width/scale by height/scale (default 2)",
    )
    parser.add_argument(
        "--only-main",
        action="store_true",
        help="Hide surrounding/rival polities and keep only the main historical territory",
    )
    parser.add_argument(
        "--hide-hydro-labels",
        action="store_true",
        help="Hide river/lake/range names while keeping the hydrography",
    )
    parser.add_argument(
        "--no-capitals",
        action="store_true",
        help="Do not mark the historical capital and Beijing",
    )
    parser.add_argument("--title", default="", help="Figure title (default: dynasty + Modern China)")
    parser.add_argument("--subtitle", default="", help="Figure subtitle")
    parser.add_argument(
        "--bbox",
        default="",
        help="Optional west,south,east,north frame, e.g. 70,16,138,54.5",
    )
    parser.add_argument(
        "--method",
        choices=["screenshot", "canvas"],
        default="screenshot",
        help="screenshot: browser plate; canvas: same compositor as the dialog button",
    )
    parser.add_argument("--url", default="", help="Use an already-running local URL instead of starting one")
    parser.add_argument("--timeout", type=float, default=45.0, help="Seconds to wait for the plate")
    parser.add_argument(
        "--out",
        default="",
        help="Output PNG path (default: exports/jiangshan-<year>-<lang>.png)",
    )
    args = parser.parse_args(argv)
    if not args.out:
        tag = f"bc{abs(args.year)}" if args.year < 0 else f"ce{args.year}"
        args.out = str(Path("exports") / f"jiangshan-{tag}-{args.lang}.png")
    return args


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    try:
        render(args)
    except KeyboardInterrupt:
        return 130
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Create the README charts from the tracked measurements. No third-party packages."""
import csv
import json
import statistics
from pathlib import Path

bench = Path("benchmarks")
runs = json.loads((bench / "runs.json").read_text())
with (bench / "paired.csv").open() as f:
    pairs = list(csv.DictReader(f))
navy = "#142e40"
teal = "#16766f"
gold = "#ffba43"
slate = "#4b6575"
parts = []


def text(x, y, s, size=15, fill=navy, weight=500, anchor="start"):
    parts.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" '
                 f'font-weight="{weight}" text-anchor="{anchor}">{s}</text>')


def rect(x, y, width, height, fill, radius=0):
    parts.append(f'<rect x="{x}" y="{y}" width="{width:.2f}" height="{height:.2f}" '
                 f'fill="{fill}" rx="{radius}"/>')


def save(name, title, height):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 {height}" '
           f'font-family="system-ui,sans-serif" role="img"><title>{title}</title>\n'
           + "\n".join(parts) + "\n</svg>\n")
    (bench / name).write_text(svg)
    parts.clear()


rect(0, 0, 920, 316, "#f3f6f7", 16)
text(30, 40, "Python time divided by C++ time", 23, navy, 750)
text(30, 67, "Each bar represents one solved yard. Cases are sorted within each algorithm.", 15, slate)
for idx, mode in enumerate(["bfs", "astar"]):
    ratios = sorted(float(r["python_us"]) / float(r["cpp_us"]) for r in pairs
                    if r["mode"] == mode and r["status"] == "solved")
    x = 72 + idx * 450
    mid = statistics.median(ratios)
    text(x, 108, ["BFS", "A*"][idx] + f"   /   {len(ratios)} yards", 16, navy, 700)
    text(x + 357, 108, f"{mid:.2f}× median", 16, teal, 750, "end")
    for val in [0, 10, 20, 30]:
        y = 283 - 4.85 * val
        text(x - 9, y + 5, f"{val}×", 13, slate, 500, "end")
        rect(x, y, 357, 1, "#c3d2d9")
    unit = 357 / len(ratios)
    for i, v in enumerate(ratios):
        rect(x + unit * i, 283 - 4.85 * v, unit - 1.6, 4.85 * v, teal, 1)
    rect(x - 2, 282 - 4.85 * mid, 361, 3, gold)
save("runtime.svg", "Median paired solver runtime ratios", 316)

rect(0, 0, 920, 344, navy, 16)
text(30, 42, "Search effort and route length", 24, "white", 750)
text(30, 70, "Totals across 48 common yards, with stack symmetry enabled.", 15, "#c8dce1")
text(213, 111, "STATES EXPANDED", 13, "#c8dce1", 700)
text(592, 111, "CRANE MOVES", 13, "#c8dce1", 700)
for i, (tag, title) in enumerate([("astar 1", "A*"), ("ida 1", "IDA*"),
                                  ("ida 3", "IDA* + table"), ("greedy 1", "Greedy"),
                                  ("weighted 1", "Weighted A*")]):
    group = [r for r in runs if r["request"].startswith(tag + " ")]
    assert len(group) == 48 and all(r["status"] == "solved" for r in group)
    y = 141 + 41*i
    text(30, y+5, title, 16, "white", 600)
    for x, value, scale, color in [
        (213, sum(r["expanded"] for r in group), .25, "#7cd3cb"),
        (592, sum(len(r["moves"]) for r in group), .40, gold)
    ]:
        rect(x, y-8, scale*value, 16, color, 3)
        text(round(x+scale*value+10), y+5, f"{value:,}", 15, "white", 600)
save("effort.svg", "Expansions and moves for five search configurations", 344)
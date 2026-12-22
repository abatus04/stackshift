# StackShift

**Find the shortest crane route through a crowded container yard.** A truck needs containers in a specific order. Only the top of each stack is accessible. Moving a container to another stack costs one operation, and loading the next requested container costs one more.

[**Open the interactive yard**](https://abatus04.github.io/stackshift/) · [Benchmark data](benchmarks/README.md) · [Search design](docs/search.md) · [Build and deployment](https://github.com/abatus04/stackshift/actions/workflows/verify.yml)

![StackShift showing the East Wharf puzzle and five solver routes](docs/desktop.png)

## Try the nine-move puzzle

Open **East Wharf**, the default yard. The truck wants A, B, C, D and E. Start by moving G from stack 1 to 3, then F from 4 to 3. A and B are now accessible.

- **Play manually.** Select a stack and then a destination. Select **Retrieve** when the requested container is on top. Use **Undo** to try another route.
- **Compare solvers.** A* and BFS both finish East Wharf in nine moves. With symmetry on, A* expands 10 states and BFS expands 19,343. Greedy also expands 10, but takes an extra move. Choose a row to inspect the route.
- **Watch the crane.** Use **Step** for one move or **Play solution** for the whole route. Pause between operations to take over. Replay speed ranges from 0.5× to 4×.
- **Make a yard.** Choose a difficulty, shuffle the layout or enter a custom arrangement. Use 2–6 stacks, capacity 1–6 and unique letters A–Z. A dash marks an empty stack. Stack strings run from bottom to top.

<details>
<summary>Phone layout and keyboard controls</summary>

<img src="docs/phone.png" width="300" alt="The phone-sized layout places solver controls below the yard">

Press 1–6 to select a stack, Escape to cancel, or Enter outside a control to retrieve. The browser respects reduced-motion preferences.

</details>

## One C++ engine, two targets

The native CLI and browser use [the same C++20 engine](src/search.cpp). A browser worker runs searches outside the rendering thread. The main thread calls the WebAssembly move validator for manual play and replay. A small SVG scene animates each lift, traverse and drop.

| Method | Next state or threshold | Shortest route when solved? |
| --- | --- | --- |
| BFS | FIFO by move depth | Yes |
| A* | Lowest `g + h` | Yes |
| IDA* | Depth-first passes bounded by `g + h` | Yes |
| Greedy best-first | Lowest `h` | No guarantee |
| Weighted A* | Lowest `g + 2h` | No guarantee |

Here `g` is the number of moves already taken. The lower bound `h` counts pending deliveries and distinct containers that must move to expose an earlier target. The [design notes](docs/search.md) explain the proof, duplicate handling, packed storage and search limits.

## What the measurements show

Across 24 seeded yards with six or seven containers, **BFS expanded 39,377 states and A* expanded 134** in total. Both returned the same optimal length on every yard. That is a 99.66% aggregate reduction in expansions with symmetry disabled for both. It measures search effort, not elapsed time.

![Search effort and move totals for five solver configurations across the same 48 yards](benchmarks/effort.svg)

Weighted A* expanded 509 states versus 707 for A* over the larger 48-case suite with symmetry enabled. It produced longer routes on 6 of the 48 yards. Greedy produced longer routes on 13.

![Paired Python to C++ runtime ratios, plotted per yard](benchmarks/runtime.svg)

For A*, the median ratio of Python time to native C++ time was **15.21× across 48 matching inputs**. Both implementations returned identical paths and visited the same number of expanded states in the comparison. These are local solver timings on one machine. They combine language, data structure and implementation differences.

[Method and limitations](benchmarks/README.md) · [All timing samples](benchmarks/paired.csv) · [336 recorded searches](benchmarks/runs.json) · [Summary](benchmarks/summary.json)

## Run locally

A C++20 compiler and CMake 3.20 or later are sufficient for the native executable and correctness tests. Run the examples below in a POSIX shell from the repository root.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel
ctest --test-dir build -V
echo 'astar 3 30000 3 ABCDE BG,CDE,H,AF' | build/stackshift
```

The CLI reads one request per line. Each response is JSON.

| Field | Values |
| --- | --- |
| Method | `bfs`, `astar`, `ida`, `greedy`, `weighted` |
| Flags | 0 disables both options. Add 1 for stack symmetry and 2 for the IDA* table. |
| Expansion limit | 1–1,000,000 |
| Stack capacity | 1–6 |
| Truck order | A nonempty sequence of distinct container letters |
| Stacks | Comma-separated columns such as `AB,C,-` |

Moves use zero-based stack numbers. A destination of `-1` means load the truck. The visualizer uses one-based labels. A limit exit returns a distinct status so it cannot be mistaken for a proof of impossibility.

### Browser build

Install [WASI SDK 24](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-24), export `WASI_SDK_PATH` pointing to its directory and use Node.js 24 for the parity check. The following assumes the native executable is already built.

```sh
bash scripts/build-web.sh
node tests/parity.mjs --native
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

Open [localhost:8000](http://localhost:8000). The demo runs entirely in the browser. The server only serves static files.

## Verification

- [C++ correctness suite](tests/checks.cpp) compares 12 configurations on 580 cases against a separate string-based BFS. It checks 6,960 results, replays returned paths, and validates the heuristic and move reversal on 2,099 initial-state transitions.
- [WebAssembly parity suite](tests/parity.mjs) compares 336 native and browser results, including full routes, expanded states and peak frontier sizes. It also replays 3,125 moves using the WebAssembly validator.
- [GitHub Actions](.github/workflows/verify.yml) builds both targets from source. A passing verification job is required before publishing the demo.

## Project origin

The problem, baseline algorithms and forced-blocker heuristic are based on [the earlier Python StackShift project](https://github.com/Pranav13072005/stackshift/tree/822fa9a44ef64ff87b1ff32a13e947114796016e). This repository implements the solver independently in C++20 and adds a packed state model, an instrumented search engine, Greedy and Weighted A*, a native-to-WebAssembly test suite and an original interactive port scene. The benchmark script loads the Python reference from a separate checkout.
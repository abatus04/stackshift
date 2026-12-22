# Reproducing the measurements

The two experiments answer different questions. The first compares algorithms inside a single C++ build. The second compares two implementations while keeping the algorithm and move order fixed.

## Workload

The [generator](../scripts/measure.py) uses 12 seeds per configuration, starting at `4300 + 100 × container_count`. It shuffles letter IDs, places each into a randomly selected non-full column and requests the first K letters in alphabetical order. Each line of [paired.csv](paired.csv) includes the exact starting columns and truck order.

| Stacks | Height | Containers | Targets | Python and C++ comparisons |
| ---: | ---: | ---: | ---: | --- |
| 4 | 3 | 6 | 3 | BFS, A* |
| 4 | 3 | 7 | 4 | BFS, A* |
| 5 | 4 | 12 | 7 | A* |
| 5 | 4 | 15 | 9 | A* |

The native run used GCC 13.3, CMake Release, Ubuntu 24.04 in WSL on an AMD Ryzen 7 260, and Python 3.12.3. All paired cases solved within the 20,000-expansion budget. The Python solver checks its cutoff before enumerating successors after it increments the counter. Its limit is set one higher to allow the same number of actual expansions.

## Algorithm comparison

[All 336 runs](runs.json) record input, route, expanded states, measured search heap and peak frontier. BFS ran only on the 24 smaller yards. Other strategies ran across all 48. Each route was replayed against the capacity and retrieval constraints.

| Configuration | Yards | Total expansions | Median peak search heap, bytes | Total moves |
| --- | ---: | ---: | ---: | ---: |
| BFS | 24 | 39,377 | 371,152 | 133 |
| BFS with symmetry | 24 | 24,870 | 185,040 | 133 |
| A* | 48 | 707 | 10,228 | 458 |
| A* with symmetry | 48 | 707 | 10,152 | 458 |
| IDA* with symmetry | 48 | 1,087 | 552 | 458 |
| IDA* with symmetry and table | 48 | 888 | 956 | 458 |
| Greedy with symmetry | 48 | 561 | 10,152 | 561 |
| Weighted A* with symmetry | 48 | 509 | 10,152 | 466 |

For the **same 24 smaller yards** without symmetry, A* expanded 134 states against BFS's 39,377 and matched all 24 shortest route lengths. The reduction is `100 × (1 − 134 / 39377) = 99.66%`. Comparing the 24-case BFS total to the 48-case A* total would mix workloads.

Symmetry helped BFS but left the A* expansion count unchanged. Enabling the IDA* table saved 199 expansions across 48 inputs while raising median peak search heap by 404 bytes. Weighted A* used eight additional moves in aggregate. Greedy used 103 more.

![Algorithm comparison](effort.svg)

## Implementation comparison

The pinned [Python reference](https://github.com/Pranav13072005/stackshift/tree/822fa9a44ef64ff87b1ff32a13e947114796016e) and native C++ CLI run on the same machine. Both use FIFO BFS, or the same forced-blocker A* heuristic with deeper-first ties and stable insertion order. Symmetry is off. The harness checks state expansion counts, status and exact move lists. It reports any mismatch as a failed assertion.

For each board and method, one untimed comparison precedes five measured calls per language with alternating order. The program stays running between inputs. Neither measurement includes file parsing, process startup, interprocess communication or output serialization. For each pair, divide the median Python duration by the median C++ duration. Report the median of these per-board ratios.

| Solver | Matched pairs | Median ratio | Range |
| --- | ---: | ---: | ---: |
| BFS | 24 | 16.09× | 8.72–25.09× |
| A* | 48 | 15.21× | 9.61–31.14× |

![Per-board runtime comparison](runtime.svg)

Small boards can finish in microseconds. The timings reflect local scheduling, data layout, allocation patterns, implementation and language runtime. They should not be generalized to other machines or industrial workloads. No physical yard data was used.

## Re-run

Build the native Release executable first. From the project root, with Python 3.12 and Git installed, run the commands below. The reference checkout stays outside this repository. Re-running replaces the generated results. Use a separate checkout to preserve the original measurements.

```sh
git clone https://github.com/Pranav13072005/stackshift.git ../stackshift-python
git -C ../stackshift-python checkout --detach 822fa9a44ef64ff87b1ff32a13e947114796016e
python3 -B scripts/measure.py ../stackshift-python
python3 scripts/charts.py
```

The [summary](summary.json) contains the paired ratios and matched expansion totals. Raw times are in microseconds. Memory accounting and exit statuses are described in [Search design](../docs/search.md).
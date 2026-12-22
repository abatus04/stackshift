"""Compare two implementations on fixed inputs. Run from the repository root."""
import csv
import json
import platform
import random
import statistics
import subprocess
import sys
import time
from pathlib import Path

REF = "822fa9a44ef64ff87b1ff32a13e947114796016e"
LIMIT = 20000
REPEATS = 5
out = Path("benchmarks")
out.mkdir(exist_ok=True)
repo = Path(sys.argv[1]).resolve()
if subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=repo, text=True).strip() != REF:
    sys.exit("Use the reference commit " + REF)
sys.path.insert(0, str(repo))
from stackshift.core.rules import Rules
from stackshift.core.state import make_state
from stackshift.solvers.astar import solve_astar
from stackshift.solvers.bfs import solve_bfs
from stackshift.solvers.heuristics import h1


def cases():
    for n, h, cnt, k in [(4, 3, 6, 3), (4, 3, 7, 4), (5, 4, 12, 7), (5, 4, 15, 9)]:
        for seed in range(12):
            rng = random.Random(4300 + 100 * cnt + seed)
            ids = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ"[:cnt])
            stacks = [""] * n
            for c in rng.sample(ids, len(ids)):
                i = rng.choice([j for j, s in enumerate(stacks) if len(s) < h])
                stacks[i] += c
            yield f"{cnt}-{seed:02d}", h, "".join(ids[:k]), stacks


def replay(stacks, targets, height, moves):
    cols = [list(s) for s in stacks]
    for i, j in moves:
        assert 0 <= i < len(cols) and cols[i]
        item = cols[i].pop()
        if j < 0:
            assert j == -1 and item == targets[0]
            targets = targets[1:]
        else:
            assert i != j and j < len(cols) and len(cols[j]) < height
            cols[j].append(item)
    assert not targets


def native(line):
    proc.stdin.write(line + "\n")
    proc.stdin.flush()
    return json.loads(proc.stdout.readline())


def reference(mode, state, rules):
    start = time.perf_counter_ns()
    # Reference tests its cutoff on increment, before generating successors.
    kw = {"max_states": LIMIT + 1, "symmetry_reduction": False}
    if mode == "bfs":
        res = solve_bfs(state, rules, **kw)
    else:
        res = solve_astar(state, rules, h1, "h1", **kw)
    elapsed = (time.perf_counter_ns() - start) / 1000
    status = "budget" if res.timed_out else "solved" if res.solvable else "impossible"
    return dict(status=status, moves=[[m.src, m.dst] for m in res.solution_moves],
                expanded=min(LIMIT, res.states_expanded), us=elapsed)


def write_csv(name, rows):
    with (out / name).open("w", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


proc = subprocess.Popen(["build/stackshift"], stdin=subprocess.PIPE,
                        stdout=subprocess.PIPE, text=True, bufsize=1)
rows, paths = [], []
for cid, height, targets, stacks in cases():
    text = ",".join(s or "-" for s in stacks)
    state = make_state(stacks)
    rules = Rules(len(stacks), height, tuple(targets))
    exact = None
    for mode in (["bfs", "astar"] if len(stacks) == 4 else ["astar"]):
        line = f"{mode} 0 {LIMIT} {height} {targets} {text}"
        a, b = native(line), reference(mode, state, rules)
        assert a["status"] == b["status"], (line, a, b)
        assert a["expanded"] == b["expanded"], (line, a, b)
        assert a["moves"] == b["moves"], (line, a, b)
        if a["status"] == "solved":
            replay(stacks, targets, height, a["moves"])
            if exact is not None:
                assert len(a["moves"]) == exact
            exact = len(a["moves"])
        native_times, py_times = [], []
        for i in range(REPEATS):
            if i % 2 == 0:
                a = native(line)
                b = reference(mode, state, rules)
            else:
                b = reference(mode, state, rules)
                a = native(line)
            assert a["moves"] == b["moves"] and a["status"] == b["status"]
            native_times.append(a["us"])
            py_times.append(round(b["us"], 3))
        rows.append(dict(case=cid, mode=mode, height=height, targets=targets, stacks=text,
                         status=a["status"], moves=len(a["moves"]) if a["status"]=="solved" else -1,
                         expanded=a["expanded"], cpp_us=statistics.median(native_times),
                         python_us=statistics.median(py_times),
                         cpp_runs=json.dumps(native_times), python_runs=json.dumps(py_times)))
    for mode, flags in [("bfs", 0), ("bfs", 1), ("astar", 0), ("astar", 1),
                        ("ida", 1), ("ida", 3), ("greedy", 1), ("weighted", 1)]:
        if mode == "bfs" and len(stacks) > 4:
            continue
        line = f"{mode} {flags} {LIMIT} {height} {targets} {text}"
        a = native(line)
        if a["status"] == "solved":
            replay(stacks, targets, height, a["moves"])
            if mode in ("bfs", "astar", "ida") and exact is not None:
                assert len(a["moves"]) == exact
        paths.append(dict(case=cid, request=line, status=a["status"], moves=a["moves"],
                          expanded=a["expanded"], peak_bytes=a["bytes"], frontier=a["frontier"]))
    print(cid, "ok", flush=True)
proc.stdin.close()
assert proc.wait() == 0
write_csv("paired.csv", rows)
(out / "runs.json").write_text(json.dumps(paths, separators=(",", ":")) + "\n")
summary = {"python": platform.python_version(), "seeded_boards": 48, "reference": REF,
           "expansion_limit": LIMIT, "repeats": REPEATS, "cpp_runs": len(paths)}
for mode in ["bfs", "astar"]:
    group = [r for r in rows if r["mode"] == mode]
    solved = [r for r in group if r["status"] == "solved"]
    summary[mode] = dict(pairs=len(group), solved=len(solved),
                         median_paired_ratio=round(statistics.median(
                             r["python_us"] / r["cpp_us"] for r in solved), 2))
pairs = [(a, b) for a in rows for b in rows if a["case"] == b["case"]
         and a["mode"] == "bfs" and b["mode"] == "astar"
         and a["status"] == b["status"] == "solved"]
summary["matched_bfs_astar"] = dict(count=len(pairs), bfs_expanded=sum(a["expanded"] for a,b in pairs),
                                   astar_expanded=sum(b["expanded"] for a,b in pairs))
print(json.dumps(summary, indent=2))
(out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
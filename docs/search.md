# Search design

## A state is a yard plus a delivery cursor

Each top-to-top relocation and each valid retrieval costs one move. Stack capacity is uniform. A goal means the entire requested sequence has been delivered. Other containers can remain in the yard.

[State and move definitions](../include/yard.hpp) use six 32-bit words and a delivery cursor. Each letter maps to a number from 1 to 26. Zero is padding. A stack occupies up to 30 bits, with the top container in the low five. A push shifts left by five bits and inserts the new ID. A pop shifts right by five. For example, `AB` encodes as `(1 << 5) | 2`, so B is accessible first.

The engine applies a candidate move, evaluates it, then reverses it before visiting a sibling. Graph search retains a packed snapshot for each accepted node. IDA* mutates the same working board throughout its traversal. The [rules implementation](../src/yard.cpp) validates input letters, targets, dimensions and capacity.

## Why the heuristic is safe

Consider a column `CDE` from bottom to top with requested order `ABCDE`. Both D and E must leave that column before C can be delivered. Neither may be delivered before C, so both require a relocation. E also obstructs D. Count E only once.

For every column, scan from the bottom and remember the earliest retrieval rank seen so far. Treat a non-target as having rank infinity. Count a container if its rank is later than the earliest rank below it. Add that count to the number of requested containers still in the yard.

1. Every pending target must be retrieved once.
2. Every counted blocker needs at least one relocation, because a target underneath must be retrieved before the blocker can leave the yard.
3. A retrieval and a relocation are different operations. Adding these two lower bounds cannot exceed the optimal remaining cost.

The estimate is also consistent. Moving the top item can remove at most its own blocker contribution. It cannot remove a blocker relationship among the remaining items. A legal retrieval removes one pending target and cannot remove a forced blocker, since the retrieved item is first in the order. Each unit-cost move therefore reduces the estimate by at most one.

## Search and pruning

- **BFS** uses an append-only vector with a read cursor. At unit cost the first generated goal is optimal.
- **A*** uses a heap ordered by smaller estimated total cost, then larger depth, then earlier insertion. Improved costs create new immutable parent records. A stale heap entry is skipped when its depth exceeds the best known depth for its key. Goals are accepted when popped.
- **IDA*** starts with the initial lower bound. A depth-first pass returns the smallest exceeded bound. The next pass uses that value. With the table disabled, an ancestor list prevents cycles. With the table enabled, a per-pass map records the cheapest visit to a key. The map is cleared between passes so a prior bound cannot exclude newly available routes.
- **Greedy** ignores the path cost when ordering its heap. **Weighted A*** adds twice the lower bound to the path cost. Both replay legal moves, but neither guarantees a shortest route.
- **Symmetry** sorts active stack words only for lookup. A permutation preserves the move cost and legal destinations because every stack has the same capacity. The actual node retains its original indices. The custom hash indexes an unordered map whose equality comparison checks the full key, including the cursor.

If crane travel distance mattered, stacks had unequal capacities or the goal named a physical bay, this symmetry would generally be invalid.

## Cost, limits and metrics

With S stacks and height H, a node has at most S(S−1) relocations and one legal retrieval. The lower bound takes O(SH) time. Insertion sorting the small canonical key takes O(S²) worst case. For an explicit graph with V states and E transitions, BFS has O(V+E) expected traversal cost under constant-time key operations and O(V) storage. The implicit graph itself can grow combinatorially. Heap operations add logarithmic overhead, and reopened or stale nodes consume additional space. Table-free IDA* retains O(depth) search state and can repeat substantial work. Its optional transposition table trades extra memory for fewer revisits.

| Response field | Meaning |
| --- | --- |
| `expanded` | Non-goal states whose successors were considered, including IDA* revisits |
| `generated` | Start state plus attempted successors |
| `pruned` | Duplicate visits rejected by the cost map or path check |
| `frontier` | Peak waiting queue or heap entries, or active expanded path depth for IDA* |
| `bytes` | High-water mark of requested live heap bytes for search vectors and maps |
| `us` | Native solve time in microseconds, excluding input and JSON formatting |

The byte counter excludes the program, thread stack, allocator bookkeeping and returned route. The browser displays WebAssembly call time including result decoding. Browser timers may have coarse resolution. Native and WebAssembly memory figures can differ because the pointer sizes and C++ libraries differ.

Search returns `solved`, `impossible`, `budget`, `depth` or `memory`. Invalid input returns `invalid`. The demo allows 30,000 expansions per solver, the native CLI accepts a configurable budget, graph search retains up to 240,000 nodes, and table-enabled IDA* caps its map at 240,000 entries. IDA* stops before expanding a non-goal at depth 128. These guards bound work but provide no wall-clock guarantee.
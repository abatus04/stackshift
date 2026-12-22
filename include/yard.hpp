#pragma once
#include <array>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace yard {
using Word = std::uint32_t;
constexpr int MaxStacks = 6, MaxHeight = 6, Truck = -1;
struct State {
    std::array<Word, MaxStacks> cols{};
    int next = 0;
    bool operator==(const State&) const = default;
};
struct Move {
    int from, to;
    bool operator==(const Move&) const = default;
};
struct Rules {
    int count = 0, height = 0, total = 0;
    std::array<int, 26> order{};
    std::array<int, 27> rank{};
};
struct Puzzle { State initial; Rules rules; };
struct Hash { std::size_t operator()(const State&) const noexcept; };

inline int top(Word w) { return static_cast<int>(w & 31U); }
inline char label(int n) { return static_cast<char>('A' + n - 1); }
inline bool full(Word w, int height) { return (w >> (5 * (height - 1))) != 0; }
inline bool goal(const State& s, const Rules& r) { return s.next == r.total; }

// The first character in each column is the bottom container.
bool parse(int height, std::string_view targets, std::string_view layout, Puzzle& out);
std::string layout(const State& s, const Rules& r);
bool legal(const State&, const Rules&, Move);
void apply(State&, Move);
void undo(State&, Move, int id);
int lowerBound(const State&, const Rules&);
State keyFor(State, const Rules&, bool symmetry);

// Visitors may return false to terminate a search early. A mutating visitor
// must restore the board before the next sibling is enumerated.
template<class Visit> void successors(const State& s, const Rules& r, Visit visit) {
    if (goal(s, r)) return;
    for (int i = 0; i < r.count; ++i) {
        if (!s.cols[i]) continue;
        if (top(s.cols[i]) == r.order[s.next] && !visit(Move{i, Truck})) return;
        for (int j = 0; j < r.count; ++j) {
            if (j != i && !full(s.cols[j], r.height) && !visit(Move{i, j})) return;
        }
    }
}

enum class Method { BFS, AStar, IDA, Greedy, Weighted };
struct Options {
    Method method = Method::AStar;
    bool symmetry = true;
    int budget = 30000;
    bool table = true; // IDA* only
};
struct Result {
    std::string status = "impossible";
    std::vector<Move> moves;
    int expanded = 0, generated = 1, peakFrontier = 1, pruned = 0;
    std::size_t peakBytes = 0;
};
Result solve(const Puzzle&, Options);
std::string report(const Result&);
} // namespace yard
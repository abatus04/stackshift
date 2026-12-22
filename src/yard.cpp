#include "yard.hpp"
#include <algorithm>

namespace yard {
bool parse(int height, std::string_view targets, std::string_view text, Puzzle& out) {
    if (height < 1 || height > MaxHeight || targets.empty() || targets.size() > 26) return false;
    Puzzle p{};
    auto& r = p.rules;
    r.height = height;
    r.rank.fill(27);
    bool seen[27]{};
    for (;;) {
        if (r.count == MaxStacks) return false;
        const auto end = text.find(',');
        const auto col = text.substr(0, end);
        if (col.empty() || col.size() > static_cast<unsigned>(height)) return false;
        Word w = 0;
        if (col != "-") for (char ch : col) {
            if (ch < 'A' || ch > 'Z') return false;
            const int id = ch - 'A' + 1;
            if (seen[id]) return false;
            seen[id] = true;
            w = (w << 5) | static_cast<Word>(id);
        }
        p.initial.cols[r.count++] = w;
        if (end == std::string_view::npos) break;
        text.remove_prefix(end + 1);
    }
    if (r.count < 2) return false;
    for (char ch : targets) {
        if (ch < 'A' || ch > 'Z') return false;
        const int id = ch - 'A' + 1;
        if (!seen[id] || r.rank[id] != 27) return false;
        r.rank[id] = r.total;
        r.order[r.total++] = id;
    }
    out = p;
    return true;
}

std::string layout(const State& s, const Rules& r) {
    std::string out;
    for (int i = 0; i < r.count; ++i) {
        if (i) out += ',';
        if (!s.cols[i]) out += '-';
        for (int k = r.height - 1; k >= 0; --k) {
            int id = top(s.cols[i] >> (5 * k));
            if (id) out += label(id);
        }
    }
    return out;
}

bool legal(const State& s, const Rules& r, Move m) {
    if (goal(s, r) || m.from < 0 || m.from >= r.count || !s.cols[m.from]) return false;
    if (m.to == Truck) return top(s.cols[m.from]) == r.order[s.next];
    return m.to >= 0 && m.to < r.count && m.from != m.to && !full(s.cols[m.to], r.height);
}
void apply(State& s, Move m) {
    const auto id = top(s.cols[m.from]);
    s.cols[m.from] >>= 5;
    if (m.to == Truck) ++s.next;
    else s.cols[m.to] = (s.cols[m.to] << 5) | id;
}
void undo(State& s, Move m, int id) {
    if (m.to == Truck) --s.next;
    else s.cols[m.to] >>= 5;
    s.cols[m.from] = (s.cols[m.from] << 5) | id;
}

// Scan once bottom-up. Any container needed later than the earliest
// target below it must be moved, no matter which stack will receive it.
int lowerBound(const State& s, const Rules& r) {
    int h = r.total - s.next;
    for (int i = 0; i < r.count; ++i) {
        int earliest = 27;
        for (int j = r.height - 1; j >= 0; --j) {
            int rank = r.rank[top(s.cols[i] >> (5 * j))];
            if (rank > earliest) ++h;
            earliest = std::min(earliest, rank);
        }
    }
    return h;
}
State keyFor(State s, const Rules& r, bool symmetry) {
    // Only the lookup key is sorted. Replay must use real column indices.
    if (symmetry) for (int i = 1; i < r.count; ++i)
        for (int j = i; j > 0 && s.cols[j] < s.cols[j-1]; --j)
            std::swap(s.cols[j], s.cols[j-1]);
    return s;
}
std::size_t Hash::operator()(const State& s) const noexcept {
    std::uint64_t v = 0x9e3779b97f4a7c15ULL + s.next;
    for (auto w : s.cols) {
        v ^= w + 0x9e3779b97f4a7c15ULL + (v << 6) + (v >> 2);
        v *= 0x100000001b3ULL;
    }
    return static_cast<std::size_t>(v ^ (v >> 32));
}
} // namespace yard
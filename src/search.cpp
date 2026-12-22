#include "yard.hpp"
#include <algorithm>
#include <limits>
#include <memory>
#include <unordered_map>

namespace yard {
namespace {
// Instrument the actual allocations made by the search containers.
// This records requested heap bytes, excluding the allocator's overhead.
struct Meter { std::size_t live = 0, peak = 0; };
template<class T> struct Measured {
    using value_type = T;
    Meter* meter;
    explicit Measured(Meter& m) : meter(&m) {}
    template<class U> Measured(const Measured<U>& other) : meter(other.meter) {}
    T* allocate(std::size_t n) {
        T* data = std::allocator<T>{}.allocate(n);
        meter->live += n * sizeof(T);
        meter->peak = std::max(meter->peak, meter->live);
        return data;
    }
    void deallocate(T* data, std::size_t n) noexcept {
        meter->live -= n * sizeof(T);
        std::allocator<T>{}.deallocate(data, n);
    }
    template<class U> bool operator==(const Measured<U>& rhs) const { return meter == rhs.meter; }
};
template<class T> using List = std::vector<T, Measured<T>>;
using Entry = std::pair<const State, int>;
using Scores = std::unordered_map<State, int, Hash, std::equal_to<State>, Measured<Entry>>;
constexpr int NodeCap = 240000;
constexpr int Infinite = std::numeric_limits<int>::max();

struct Node { State board; int parent, g; Move via; };
struct Priority {
    int rank, g, index;
    bool operator<(const Priority& other) const {
        if (rank != other.rank) return rank > other.rank;
        if (g != other.g) return g < other.g;
        return index > other.index;
    }
};

struct Search {
    const Rules& r;
    Options opt;
    Meter meter{};
    Result result{};
    Scores best{Measured<Entry>(meter)};

    bool limit() {
        if (result.expanded < opt.budget) return false;
        result.status = "budget";
        return true;
    }
    bool improve(const State& key, int g) {
        auto [it, inserted] = best.try_emplace(key, g);
        if (inserted) return true;
        if (it->second <= g) { ++result.pruned; return false; }
        it->second = g;
        return true;
    }
    int rank(const State& s, int g) const {
        const int h = lowerBound(s, r);
        if (opt.method == Method::Greedy) return h;
        if (opt.method == Method::Weighted) return g + 2*h;
        return g + h;
    }
    void graph(const State& start) {
        const bool fifo = opt.method == Method::BFS;
        List<Node> nodes{Measured<Node>(meter)};
        List<Priority> heap{Measured<Priority>(meter)};
        int cursor = 0;
        auto push = [&](Node n) {
            const int idx = static_cast<int>(nodes.size());
            nodes.push_back(n);
            if (!fifo) {
                heap.push_back({rank(n.board, n.g), n.g, idx});
                std::push_heap(heap.begin(), heap.end());
            }
            const int count = fifo ? idx + 1 - cursor : static_cast<int>(heap.size());
            result.peakFrontier = std::max(count, result.peakFrontier);
        };
        auto finish = [&](int idx) {
            for (; nodes[idx].parent >= 0; idx = nodes[idx].parent)
                result.moves.push_back(nodes[idx].via);
            std::reverse(result.moves.begin(), result.moves.end());
            result.status = "solved";
        };
        push({start, -1, 0, {-1,-1}});
        improve(keyFor(start, r, opt.symmetry), 0);
        while (fifo ? cursor < static_cast<int>(nodes.size()) : !heap.empty()) {
            int idx;
            if (fifo) idx = cursor++;
            else {
                std::pop_heap(heap.begin(), heap.end());
                idx = heap.back().index;
                heap.pop_back();
            }
            // Copy the node before appending to a potentially growing vector.
            auto [s, parent, g, via] = nodes[idx];
            if (!fifo && g != best.find(keyFor(s, r, opt.symmetry))->second) continue;
            if (goal(s, r)) { finish(idx); return; }
            if (limit()) return;
            ++result.expanded;
            bool stop = false;
            successors(s, r, [&](Move m) {
                ++result.generated;
                int id = top(s.cols[m.from]);
                apply(s, m);
                if (improve(keyFor(s, r, opt.symmetry), g + 1)) {
                    if (nodes.size() == NodeCap) {
                        result.status = "memory";
                        stop = true;
                    } else {
                        push({s, idx, g+1, m});
                        if (fifo && goal(s, r)) {
                            finish(static_cast<int>(nodes.size())-1);
                            stop = true;
                        }
                    }
                }
                undo(s, m, id);
                return !stop;
            });
            if (stop) return;
        }
    }

    // Return the smallest cost exceeding this threshold. A fresh score
    // table per iteration prevents old bounds from suppressing new work.
    int visit(State& s, int depth, int bound, List<Move>& path, List<State>& ancestors) {
        int f = depth + lowerBound(s, r);
        if (f > bound) return f;
        if (goal(s, r)) {
            result.moves.assign(path.begin(), path.end());
            result.status = "solved";
            return Infinite;
        }
        if (depth >= 128) { result.status = "depth"; return Infinite; }
        State key = keyFor(s, r, opt.symmetry);
        if (opt.table) {
            if (best.size() >= NodeCap) { result.status = "memory"; return Infinite; }
            if (!improve(key, depth)) return Infinite;
        } else if (std::find(ancestors.begin(), ancestors.end(), key) != ancestors.end()) {
            ++result.pruned;
            return Infinite;
        }
        if (limit()) return Infinite;
        ++result.expanded;
        ancestors.push_back(key);
        result.peakFrontier = std::max(result.peakFrontier, depth + 1);
        int next = Infinite;
        successors(s, r, [&](Move m) {
            ++result.generated;
            const int id = top(s.cols[m.from]);
            apply(s, m);
            path.push_back(m);
            next = std::min(next, visit(s, depth+1, bound, path, ancestors));
            path.pop_back();
            undo(s, m, id);
            return result.status == "impossible";
        });
        ancestors.pop_back();
        return next;
    }
    void iterative(State s) {
        List<Move> path{Measured<Move>(meter)};
        List<State> ancestors{Measured<State>(meter)};
        int bound = lowerBound(s, r);
        while (bound != Infinite && result.status == "impossible") {
            best.clear();
            bound = visit(s, 0, bound, path, ancestors);
        }
    }
};
} // namespace

Result solve(const Puzzle& p, Options options) {
    Search job{p.rules, options};
    if (options.method == Method::IDA) job.iterative(p.initial);
    else job.graph(p.initial);
    job.result.peakBytes = job.meter.peak;
    return std::move(job.result);
}

std::string report(const Result& r) {
    std::string s = "{\"status\":\"" + r.status + "\",\"expanded\":" + std::to_string(r.expanded)
        + ",\"generated\":" + std::to_string(r.generated) + ",\"pruned\":" + std::to_string(r.pruned)
        + ",\"frontier\":" + std::to_string(r.peakFrontier) + ",\"bytes\":" + std::to_string(r.peakBytes)
        + ",\"moves\":[";
    for (auto m : r.moves) {
        if (s.back() == ']') s += ',';
        s += "[" + std::to_string(m.from) + "," + std::to_string(m.to) + "]";
    }
    return s + "]}";
}
} // namespace yard
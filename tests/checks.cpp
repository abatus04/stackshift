#include "yard.hpp"
#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <queue>
#include <set>
#include <utility>

using namespace yard;
#define CHECK(condition) do { if (!(condition)) { \
    std::cerr << "Failure at " << __LINE__ << ": " << #condition << '\n'; std::exit(1); \
} } while (false)

using Board = std::vector<std::string>;

// This oracle copies strings, uses no packed operations, and never sorts stacks.
int oracle(const Board& board, const std::string& targets, int height) {
    using Item = std::pair<Board,int>;
    std::queue<Item> q;
    std::set<Board> seen;
    q.emplace(board,0);
    seen.insert(board);
    int initial = 0;
    for (auto& c : board) initial += int(c.size());
    while (!q.empty()) {
        auto [b,depth] = q.front();
        q.pop();
        int done = initial;
        for (auto& c : b) done -= int(c.size());
        if (done == int(targets.size())) return depth;
        for (int i=0; i<int(b.size()); ++i) if (!b[i].empty()) {
            for (int j=-1; j<int(b.size()); ++j) {
                if (i == j || (j >= 0 && int(b[j].size()) == height)) continue;
                if (j < 0 && b[i].back() != targets[done]) continue;
                Board next = b;
                if (j >= 0) next[j].push_back(b[i].back());
                next[i].pop_back();
                if (seen.insert(next).second) q.emplace(next,depth+1);
            }
        }
    }
    return -1;
}

int cases = 0, comparisons = 0, edges = 0;
void checkBoard(Board b, std::string targets, int height) {
    std::string text;
    for (auto& c : b) {
        if (!text.empty()) text += ',';
        text += c.empty() ? "-" : c;
    }
    Puzzle p;
    CHECK(parse(height,targets,text,p));
    CHECK(layout(p.initial,p.rules) == text);
    int exact = oracle(b,targets,height);
    int h = lowerBound(p.initial,p.rules);
    CHECK(exact < 0 || h <= exact);
    State s = p.initial;
    successors(s,p.rules,[&](Move m) {
        CHECK(legal(s,p.rules,m));
        int id = top(s.cols[m.from]);
        apply(s,m);
        CHECK(h <= 1 + lowerBound(s,p.rules));
        undo(s,m,id);
        CHECK(s == p.initial);
        ++edges;
        return true;
    });
    for (int mode=0; mode<5; ++mode) for (bool symmetry : {false,true}) {
        for (int table=0; table <= (mode == 2 ? 1 : 0); ++table) {
            Result r = solve(p,{Method(mode),symmetry,50000,table != 0});
            CHECK(r.status == (exact < 0 ? "impossible" : "solved"));
            if (exact >= 0) {
                if (mode <= 2) CHECK(int(r.moves.size()) == exact);
                CHECK(int(r.moves.size()) >= exact);
                auto copy = b;
                int index = 0;
                for (auto m : r.moves) {
                    CHECK(m.from >= 0 && m.from < int(copy.size()) && !copy[m.from].empty());
                    char id = copy[m.from].back();
                    copy[m.from].pop_back();
                    if (m.to == -1) {
                        CHECK(index < int(targets.size()) && targets[index] == id);
                        ++index;
                    } else {
                        CHECK(m.from != m.to && m.to >= 0 && m.to < int(copy.size()));
                        CHECK(int(copy[m.to].size()) < height);
                        copy[m.to].push_back(id);
                    }
                }
                CHECK(index == int(targets.size()));
            }
            ++comparisons;
        }
    }
    ++cases;
}

int main() {
    Puzzle p;
    for (auto bad : {"A","A,,B","AB,A","AB,C,","A,B,-,-,-,-,-","a,B","A,Z!","ABC,D"})
        CHECK(!parse(2,"A",bad,p));
    CHECK(!parse(6,"BB","B,-",p));
    CHECK(!parse(0,"A","A,B",p));
    CHECK(!parse(7,"A","A,B",p));
    CHECK(!parse(2,"Z","AB,C",p));
    CHECK(parse(6,"Z","ABCDEF,GHIJKL,MNOPQR,STUVWX,YZ,-",p));
    CHECK(layout(p.initial,p.rules) == "ABCDEF,GHIJKL,MNOPQR,STUVWX,YZ,-");
    CHECK(!legal(p.initial,p.rules,{-1,1}));
    CHECK(!legal(p.initial,p.rules,{0,6}));
    CHECK(!legal(p.initial,p.rules,{4,0}));
    CHECK(!legal(p.initial,p.rules,{4,4}));
    CHECK(!legal(p.initial,p.rules,{0,-1}));
    CHECK(parse(3,"AB","ABC,DE,-",p));
    CHECK(lowerBound(p.initial,p.rules)==4);
    for (int mode=0;mode<5;++mode) CHECK(solve(p,{Method(mode),true,1}).status == "budget");
    checkBoard({"AB","CD"},"AC",2);
    checkBoard({"AB","CD"},"BA",2);
    checkBoard({"ABC","DE","FG",""},"ADF",3);
    checkBoard({"A","",""},"A",3);
    std::string ids = "ABCD";
    do {
        for (int a=0;a<=2;++a) for (int b=0;b<=2;++b) {
            if (4-a-b > 2) continue;
            Board yard{ids.substr(0,a),ids.substr(a,b),ids.substr(a+b)};
            for (auto targets : {"A","AC","ABC","ABCD"}) checkBoard(yard,targets,2);
        }
    } while (std::next_permutation(ids.begin(),ids.end()));
    std::cout << cases << " boards, " << comparisons << " solver comparisons, "
              << edges << " one-move checks. All passed.\n";
}
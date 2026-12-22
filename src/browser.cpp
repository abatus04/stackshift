#include "yard.hpp"
#include <cstdio>
namespace {
char inputs[128]{};
std::string answer;
const char* invalid() { return "{\"status\":\"invalid\"}"; }
}
extern "C" char* input_ptr() { return inputs; }
// Slots [0,32) and [32,128) hold NUL-terminated targets and yard strings.
extern "C" const char* run(int height, int method, int flags, int budget, int from, int to) {
    using namespace yard;
    inputs[31] = inputs[127] = 0;
    Puzzle p;
    if (!parse(height, inputs, inputs+32, p)) return invalid();
    if (method == -1) {
        Move m{from,to};
        if (!legal(p.initial,p.rules,m)) return invalid();
        apply(p.initial,m);
        answer = "{\"status\":\"ok\",\"layout\":\"" + layout(p.initial,p.rules) + "\"}";
    } else {
        if (method < 0 || method > 4 || budget < 1 || budget > 100000) return invalid();
        answer = report(solve(p,{static_cast<Method>(method),bool(flags&1),budget,bool(flags&2)}));
    }
    return answer.c_str();
}
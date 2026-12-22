#include "yard.hpp"
#include <chrono>
#include <iostream>
#include <sstream>

// One request per line makes it possible to measure repeated solves while
// excluding process startup, parsing, output formatting and interprocess I/O.
int main() {
    using namespace yard;
    const std::vector<std::string> names{"bfs","astar","ida","greedy","weighted"};
    std::string line;
    while (std::getline(std::cin,line)) {
        std::istringstream in(line);
        std::string name, targets, text, extra;
        int flags, budget, capacity;
        Puzzle p;
        int method = -1;
        in >> name;
        for (int i=0; i<5; ++i) if (name == names[i]) method = i;
        if (method < 0 || !(in >> flags >> budget >> capacity >> targets >> text)
            || in >> extra || flags < 0 || flags > 3 || budget < 1 || budget > 1000000
            || !parse(capacity,targets,text,p)) {
            std::cout << "{\"status\":\"invalid\"}" << std::endl;
            continue;
        }
        auto begin = std::chrono::steady_clock::now();
        auto r = solve(p, {static_cast<Method>(method), bool(flags&1), budget, bool(flags&2)});
        double us = std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-begin).count();
        auto json = report(r);
        json.pop_back();
        std::cout << json << ",\"us\":" << us << "}" << std::endl;
    }
}
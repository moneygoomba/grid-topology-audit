# GridTrace — topology audit laboratory

**An offline, evidence-facing graph explorer for fictional distribution / battery-site data.** Explore how open, closed and unknown edge states change modeled source reachability, compare graph observations with simulated voltage/current records, and quantify single-edge cut sensitivity. Built with native JavaScript and SVG; no packages, APIs, or accounts.

> **Educational only.** A connected graph is not an energized system. This tool does not control equipment, calculate protection settings, provide switching instructions, evaluate synchronization, establish an electrical safe work condition, or certify field data. All network names, observations, time stamps and demands are synthetic.

## Run it

Open **index.html** in a modern browser. No install or network connection is required. The app works directly from the project directory and can be hosted as a static GitHub Pages site.

For repeatable verification (Node.js 18+):

    node --test tests.js ui-smoke.js
    node benchmark.js

## Two-minute walkthrough

1. **Baseline** — two source components, 1,000 kW of modeled consuming demand with confirmed graph paths.
2. **Observation conflict** — one modeled link reports open, yet an observation reports current; a 280 kW load loses a modeled route, and a synthetic voltage observation contradicts that route classification.
3. **Uncertain path** — the load is possible-only, because the alternative route includes an unknown edge. A deterministic witness highlights the candidate path.
4. **Source ambiguity** — both available sources share a confirmed graph component. The engine reports this graph property, not a claim about parallel operation or synchronization.
5. **Structural loop** — a fundamental cycle is identified with a concrete edge witness. Observe how the hypothetical single-edge impact of Link A–B changes from 280 kW to zero.
6. **Restored fixture** — return to the initial synthetic graph and compare results. Use **Export audit** to save the current inputs, classification, and evidence as JSON.

The timeline supports manual frame selection and replay. Select a node, line, finding, or cut-impact row to inspect its evidence. Search is deterministic; data never leaves the browser.

## Reproducible results

| Synthetic frame | Confirmed path kW | Possible-only kW | No path kW | Confirmed components | Independent cycles | Findings |
|---|---:|---:|---:|---:|---:|---:|
| Baseline | 1000 | 0 | 0 | 2 | 0 | 0 |
| Observation conflict | 720 | 0 | 280 | 3 | 0 | 3 |
| Uncertain path | 720 | 280 | 0 | 3 | 0 | 2 |
| Source ambiguity | 1000 | 0 | 0 | 1 | 0 | 1 |
| Structural loop | 1000 | 0 | 0 | 2 | 1 | 1 |
| Restored fixture | 1000 | 0 | 0 | 2 | 0 | 0 |

This table is a deterministic synthetic fixture benchmark, not measurements of a real network or performance claims. Running the benchmark regenerates it and times repeated pure-graph audits.

## Methodology

Define an undirected input graph G = (V, E), where source availability, edge position, and observation fields are explicit fixture data. Each edge is classified as closed, open, or unknown.

- **Confirmed graph** uses closed edges only. Multi-source BFS from available source nodes identifies confirmed graph-reachable nodes. The engine returns a shortest-hop witness path; sorted source and edge IDs make ties reproducible.
- **Possible graph** adds unknown edges. A node is *possible-only* if it is reached in the possible graph but not the confirmed graph. Others have no modeled source path.
- **Demand balance:** total = confirmed + possible-only + disconnected, where each total is the sum of modeled positive demand kW for that node class. Storage is modeled explicitly as a consuming demand in this fictional fixture, not a dispatch model.
- **Components and source ambiguity:** graph traversal identifies connected components and counts available modeled sources. A possible graph can reveal potential source-component joins.
- **Independent cycle witnesses:** a deterministic spanning forest is constructed from sorted confirmed edges. A non-tree edge whose endpoints already connect closes a fundamental cycle. This identifies structural loops, not fault current or unsafe states. The simple educational implementation uses a graph search on each candidate edge.
- **Observation checks:** an open edge reporting absolute current above 0.5 A, an isolated node reporting more than 0.1 per-unit voltage, or a confirmed graph-reachable node reporting 0.1 pu or lower produces a data-consistency finding. These fixed demonstrative thresholds are *illustrative fixture tolerances only*, not protection settings or real engineering acceptance criteria. Missing observations stay missing, and zero current on a closed edge is not itself a contradiction.
- **Single-edge sensitivity:** for each confirmed edge e, recompute the confirmed-reachable set without e. Impact = sum of demand kW for nodes reachable before omission but not after omission. This is graph counterfactual sensitivity only; it ignores capacity, actual flow, time, and equipment dynamics.

For n nodes and m eligible edges, adjacency construction and one reachability pass cost O(n + m), excluding deterministic sorting. Every edge sensitivity recomputes reachability, so the bounded teaching implementation costs O(m(n+m)), excluding sorting. Independent cycle witness generation has the same worst-case traversal order. A production system would need measured performance, richer modeling, source provenance, and domain validation.

## Data contract

- Node: stable string id, label, type (source/bus/load/storage), source availability boolean if source, optional nonnegative demandKw, optional nonnegative voltagePu. Rendering coordinates are fixture metadata.
- Edge: stable string id, label, endpoint ids, status (closed/open/unknown), optional signed currentA and rendering vias.
- Null or absent observations are missing; NaN/Infinity, duplicate identifiers within each category, absent endpoints, self-edges, malformed states, and invalid source availability fail validation.
- Export includes the current scenario and synthetic input graph plus paths, conditions, components, loop witnesses, findings, and cut impacts.

## Project layout

- index.html — application shell and accessible controls
- styles.css — responsive visual theme
- app.js — SVG renderer, timeline, inspectors, local JSON export
- core.js — reusable pure analysis and schema checks (browser and CommonJS)
- fixtures.js — six deterministic fictional frames
- tests.js — unit and property-style cross-checks, including 40 generated graphs
- benchmark.js — reproducible synthetic results and local runtime timing
- ui-smoke.js — dependency-free DOM-shaped entry-script smoke test (logic only, not a screenshot or real-browser layout assertion)

## Limits and truthful interpretation

No load flow; voltage, current and source availability are input observations, not solved physical values. No impedance, phase, reactive power, grounding, relay settings, transient physics, data freshness or hardware validation. A modeled island can have unmodeled sources or stale observations. A confirmed route can have zero voltage. A possible route is uncertainty, not a probability. Counterfactual edge removal is conceptual only. Real commissioning decisions require authorized site procedures, validated diagrams and competent qualified personnel.

License: MIT.

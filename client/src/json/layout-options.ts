const edgeCoordsId = 'org.eclipse.elk.json.edgeCoords';

export function forceParentEdgeCoords(graph: {
    layoutOptions?: Record<string, unknown>;
    properties?: Record<string, unknown>;
}): void {
    const options = graph.layoutOptions || graph.properties || {};
    // ELK accepts the full ID and dot-delimited suffixes of it.
    for (const key of Object.keys(options)) {
        if (key === edgeCoordsId || edgeCoordsId.endsWith('.' + key)) {
            delete options[key];
        }
    }
    options[edgeCoordsId] = 'PARENT';
    graph.layoutOptions = options;
}

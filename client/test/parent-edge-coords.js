const assert = require('assert');
const ELK = require('elkjs-latest');
const { forceParentEdgeCoords } = require('../lib/json/layout-options');

const edgeCoordsId = 'org.eclipse.elk.json.edgeCoords';

async function testParentEdgeCoords() {
    const graph = {
        id: 'root',
        layoutOptions: {
            [edgeCoordsId]: 'PARENT',
            'json.edgeCoords': 'ROOT',
            edgeCoords: 'ROOT',
            'elk.direction': 'RIGHT'
        },
        properties: { 'elk.direction': 'DOWN' },
        children: [{
            id: 'parent',
            children: [
                { id: 'a', width: 20, height: 20 },
                { id: 'b', width: 20, height: 20 }
            ],
            edges: [{ id: 'e', sources: ['a'], targets: ['b'] }]
        }]
    };

    forceParentEdgeCoords(graph);
    assert.deepStrictEqual(graph.layoutOptions, {
        'elk.direction': 'RIGHT',
        [edgeCoordsId]: 'PARENT'
    });

    const result = await new ELK().layout(graph);
    const parent = result.children[0];
    const source = parent.children.find(node => node.id === 'a');
    assert.deepStrictEqual(parent.edges[0].sections[0].startPoint, {
        x: source.x + source.width,
        y: source.y + source.height / 2
    });

    const legacy = { properties: { edgeCoords: 'ROOT', 'elk.direction': 'DOWN' } };
    forceParentEdgeCoords(legacy);
    assert.deepStrictEqual(legacy.layoutOptions, {
        'elk.direction': 'DOWN',
        [edgeCoordsId]: 'PARENT'
    });

    const defaults = {};
    forceParentEdgeCoords(defaults);
    assert.deepStrictEqual(defaults.layoutOptions, { [edgeCoordsId]: 'PARENT' });
}

testParentEdgeCoords().catch(error => {
    console.error(error);
    process.exitCode = 1;
});

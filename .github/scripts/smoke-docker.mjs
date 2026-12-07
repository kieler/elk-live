import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const base = 'http://127.0.0.1:8080';
const documentUri = 'inmemory:/offline-smoke.elkt';
const graph = `algorithm: elk.layered
direction: RIGHT
considerModelOrder.strategy: NODES_AND_EDGES
crossingMinimization.forceNodeModelOrder: true

node a { layout [ size: 40, 30 ] }
node b { layout [ size: 40, 30 ] }
node c { layout [ size: 40, 30 ] }

edge a -> c
edge b -> c
`;

async function waitForHomepage() {
    const deadline = Date.now() + 120_000;
    do {
        try {
            const response = await fetch(base, { signal: AbortSignal.timeout(2_000) });
            if (response.ok && (await response.text()).includes('elkgraph.html')) {
                return;
            }
        } catch {
            // Jetty may still be starting.
        }
        await delay(1_000);
    } while (Date.now() < deadline);
    throw new Error('ELK Live homepage did not become available');
}

function waitForMessage(socket, description, matches) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            finish(() => reject(new Error(`Timed out waiting for ${description}`)));
        }, 30_000);
        function finish(callback) {
            clearTimeout(timer);
            socket.removeEventListener('message', onMessage);
            socket.removeEventListener('close', onClose);
            callback();
        }
        function onClose() {
            finish(() => reject(new Error(`WebSocket closed while waiting for ${description}`)));
        }
        function onMessage(event) {
            try {
                const message = JSON.parse(event.data);
                if (message.error) {
                    throw new Error(message.error.message);
                }
                if (matches(message)) {
                    finish(() => resolve(message));
                }
            } catch (error) {
                finish(() => reject(error));
            }
        }
        socket.addEventListener('message', onMessage);
        socket.addEventListener('close', onClose);
    });
}

function waitForLayout(socket, version, expectedOrder) {
    let lastPositions;
    return waitForMessage(socket, `layout from ${version}`, message => {
        if (message.method !== 'diagram/accept') {
            return false;
        }
        const children = message.params?.action?.newRoot?.children;
        const position = id => children?.find(node => node.id === `graph.${id}`)?.position;
        const [a, b, c] = ['a', 'b', 'c'].map(position);
        if (!a || !b || !c) {
            return false;
        }

        lastPositions = { a, b, c };
        // A pending update can still contain the previous version's layout.
        const order = a.y < b.y ? 'ab' : a.y > b.y ? 'ba' : undefined;
        return c.x > Math.max(a.x, b.x) && order !== undefined &&
            (expectedOrder === undefined || order === expectedOrder);
    }).catch(error => {
        if (lastPositions) {
            console.error(`Last layout received while waiting for ${version}:`, lastPositions);
        }
        throw error;
    });
}

await waitForHomepage();
console.log('ELK Live served the homepage');

const socket = new WebSocket(base.replace('http:', 'ws:') + '/elkgraph');
try {
    await once(socket, 'open', { signal: AbortSignal.timeout(10_000) });
    const send = (method, params, id) => socket.send(JSON.stringify({ jsonrpc: '2.0', method, params, id }));
    const initialized = waitForMessage(socket, 'language server initialization', message => message.id === 1);
    send('initialize', { processId: null, rootUri: 'file:///tmp/elk-live-smoke', capabilities: {} }, 1);
    assert.ok((await initialized).result?.capabilities);
    send('initialized', {});
    const initialLayout = waitForLayout(socket, 'the default engine');
    send('textDocument/didOpen', {
        textDocument: { uri: documentUri, languageId: 'elkt', version: 1, text: graph }
    });
    await initialLayout;

    for (const [version, order] of [['0.7.1', 'ba'], ['0.12.0', 'ab']]) {
        const layout = waitForLayout(socket, version, order);
        send('diagram/accept', { clientId: 'sprotty', action: { kind: 'versionChange', version } });
        await layout;
        console.log(`ELK ${version} laid out the test graph`);
    }
} finally {
    socket.close();
}

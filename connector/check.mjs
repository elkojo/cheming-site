// Asks a running connector real questions and compares the answers. Usage: node check.mjs [address]
// Without an address it checks the public one from src/data/connector.ts.
import { connector } from '../src/data/connector.ts';

const address = process.argv[2] ?? connector.address;
let id = 0;
async function call(method, params) {
  const res = await fetch(address, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'user-agent': 'cheming-site-check' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status} ${body.slice(0, 200)}`);
  // the answer comes as plain JSON or as an event stream ("data: {...}"), depending on the client's protocol version
  const msg = JSON.parse(body.match(/^data: (.*)$/m)?.[1] ?? body);
  if (msg.error) throw new Error(`${method}: ${JSON.stringify(msg.error)}`);
  return msg.result;
}
async function check() {
  const init = await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'cheming-site-check', version: '1' } });
  if (init.serverInfo.name !== 'cheming-site') throw new Error('another server answers');
  const names = (await call('tools/list', {})).tools.map((t) => t.name).sort().join();
  if (names !== 'find_tools,get_tool_inputs,run_tool') throw new Error(`unexpected actions: ${names}`);
  const ask = async (tool, inputs, wanted) => {
    const text = (await call('tools/call', { name: 'run_tool', arguments: { tool, inputs } })).content[0].text;
    for (const w of wanted) if (!text.includes(w)) throw new Error(`${tool}: "${w}" is missing in: ${text.slice(0, 400)}`);
  };
  await ask('unit-conversion', { quantity: 'length', value: '10 m', to: 'ft' }, ['32.8084', 'https://cheming.site/unit-conversion/#']);
  await ask('drum', { orientation: 'horizontal', heads: 'flat', D: '2 m', L: '5 m', NLL: '1 m' }, ['7.85', 'https://cheming.site/drum/#']);
}
// a new address can take a few minutes to answer everywhere
const tries = process.argv[2] ? 1 : 10;
for (let n = 1; ; n++) {
  try { await check(); console.log(`Connector answers correctly: ${address}`); break; }
  catch (e) {
    console.log(`Try ${n} of ${tries}: ${e.message}`);
    if (n === tries) process.exit(1);
    await new Promise((r) => setTimeout(r, 20000));
  }
}

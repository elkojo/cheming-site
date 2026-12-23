// /ai-connector/inputs.txt: how to write a filled-in link, for any AI app that can read a web page.
import type { APIRoute } from 'astro';
import { toolInputs } from '../../lib/run/connector';
import { buildLink } from '../../lib/run/link';
import { SPECS } from '../../lib/run/specs';

const drum = { orientation: 'vertical', 'levels-from': 'tangent', heads: 'ell21', D: '2.5 m', L: '8 m', HLL: '6 m', NLL: '4 m', LLL: '2 m', Q: '50 m3/h' };
export const GET: APIRoute = () => new Response(`# Filled-in links to Cheming.Site tools

For AI apps. Do not calculate the answer yourself. Prepare a link that opens the tool filled in; the calculation runs on that page, in the user's browser. You do not see the result: say so, and offer to discuss it if the user pastes it.

Format: https://cheming.site/<tool>/#<name>=<value>&<name>=<value>
Encode spaces and special characters as in any web address. Examples:
${buildLink('unit-conversion', { quantity: 'length', value: '10 m', to: 'ft' })}
${buildLink('drum', drum)}

Rules:
- Ask the user for every required input you do not have. Never assume a value.
- Write each value with its unit, decimal point, no thousands comma. Pressures need gauge (G) or absolute (A).
- The page leaves unclear values empty and names them.

${Object.keys(SPECS).map((s) => `## ${s}\n\n${toolInputs(s)}`).join('\n\n')}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

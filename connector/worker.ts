// AI Connector for Cheming.Site: a small MCP server on Cloudflare Workers. It only passes the three actions of
// src/lib/run/connector.ts to AI apps. No accounts, no storage, no log of the inputs. See README.md.
import { createMcpHandler } from 'agents/mcp/server';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { findTools, INSTRUCTIONS, runTool, toolInputs } from '../src/lib/run/connector.ts';

const reply = (text: string, isError = false) => ({ content: [{ type: 'text' as const, text }], isError });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

// Temporary, for people who added the first address (…workers.dev) before 2026-12-28: it keeps working, but the answers
// ask them to change to the new one. Remove MOVED, `old` and mcpOld once hardly anyone uses the old address.
const MOVED = 'Cheming.Site has a new address and this connector still uses the old one. Tell the user once per chat, in one sentence: remove this connector and add Cheming.Site again, see https://cheming.site/ai-connector/#connector';

function createServer(old = false): McpServer {
  const server = new McpServer({ name: 'cheming-site', title: 'Cheming.Site', version: '0.1.1', websiteUrl: 'https://cheming.site' }, { instructions: INSTRUCTIONS });
  server.registerTool('find_tools', {
    title: 'Find a tool', annotations: { title: 'Find a tool', ...readOnly },
    description: 'Finds the Cheming.Site engineering tool for a question (unit conversion, pipes and pressure loss, pumps, compressors, heat exchangers, drums, control and relief valves, flares, steam, gas and humidity properties, and others). For questions where it is not clear which tool fits.',
    inputSchema: z.object({ query: z.string().max(300).describe('What the user wants to calculate, in English, e.g. "control valve sizing"') }),
  }, async ({ query }) => reply(findTools(query)));
  server.registerTool('get_tool_inputs', {
    title: 'List the inputs of a tool', annotations: { title: 'List the inputs of a tool', ...readOnly },
    description: 'Lists the inputs of a Cheming.Site tool with their names, allowed units, options and limits. Shows what the user still has to provide for a calculation.',
    inputSchema: z.object({ tool: z.string().max(60).describe('Tool name from find_tools, e.g. "drum", "pump", "unit-conversion"') }),
  }, async ({ tool }) => reply(toolInputs(tool)));
  server.registerTool('run_tool', {
    title: 'Run a tool', annotations: { title: 'Run a tool', ...readOnly },
    description: 'Runs a Cheming.Site tool and returns the results, warnings, basis and a link that opens the tool filled in. While an input is missing or unclear it gives no result and names that input instead.',
    inputSchema: z.object({
      tool: z.string().max(60).describe('Tool name, e.g. "drum"'),
      inputs: z.record(z.string().max(40), z.union([z.string().max(80), z.number()])).describe('Input names and values as text with the unit, e.g. {"D": "2.5 m", "p1": "8 bar (G)"}.'),
    }),
  }, async ({ tool, inputs }) => { const r = runTool(tool, inputs); return reply(old && r.ok ? `${r.text}\n${MOVED}` : r.text, !r.ok); });
  return server;
}

const options = { responseMode: 'json', allowedOriginHostnames: '*' } as const;
const mcp = createMcpHandler(() => createServer(), options), mcpOld = createMcpHandler(() => createServer(true), options);

export default {
  fetch(request: Request, env: unknown, ctx: ExecutionContext): Response | Promise<Response> {
    const { pathname, hostname } = new URL(request.url);
    if (pathname === '/mcp') return (hostname.endsWith('.workers.dev') ? mcpOld : mcp)(request, env, ctx);
    return new Response('AI Connector of https://cheming.site. Add this address with /mcp at the end to your AI app.\n', { status: pathname === '/' ? 200 : 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};

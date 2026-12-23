// AI Connector for Cheming.Site: a small MCP server on Cloudflare Workers. It only passes the three actions of
// src/lib/run/connector.ts to AI apps. No accounts, no storage, no log of the inputs. See README.md.
import { createMcpHandler } from 'agents/mcp/server';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { findTools, INSTRUCTIONS, runTool, toolInputs } from '../src/lib/run/connector.ts';

const reply = (text: string, isError = false) => ({ content: [{ type: 'text' as const, text }], isError });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function createServer(): McpServer {
  const server = new McpServer({ name: 'cheming-site', title: 'Cheming.Site', version: '0.1.0', websiteUrl: 'https://cheming.site' }, { instructions: INSTRUCTIONS });
  server.registerTool('find_tools', {
    title: 'Find a tool', annotations: readOnly,
    description: 'Finds the Cheming.Site engineering tool for a question (unit conversion, pipes and pressure loss, pumps, compressors, heat exchangers, drums, control and relief valves, flares, steam, gas and humidity properties, and others). Call it first when you are not sure which tool fits.',
    inputSchema: z.object({ query: z.string().max(300).describe('What the user wants to calculate, in English, e.g. "control valve sizing"') }),
  }, async ({ query }) => reply(findTools(query)));
  server.registerTool('get_tool_inputs', {
    title: 'List the inputs of a tool', annotations: readOnly,
    description: 'Lists the inputs of a Cheming.Site tool with their names, allowed units, options and limits. Call it before run_tool, then ask the user for what is missing.',
    inputSchema: z.object({ tool: z.string().max(60).describe('Tool name from find_tools, e.g. "drum", "pump", "unit-conversion"') }),
  }, async ({ tool }) => reply(toolInputs(tool)));
  server.registerTool('run_tool', {
    title: 'Run a tool', annotations: readOnly,
    description: 'Runs a Cheming.Site tool and returns the results, warnings, basis and a link that opens the tool filled in. Gives no result while an input is missing or unclear; ask the user then. Report its numbers unchanged and never calculate them yourself.',
    inputSchema: z.object({
      tool: z.string().max(60).describe('Tool name, e.g. "drum"'),
      inputs: z.record(z.string().max(40), z.union([z.string().max(80), z.number()])).describe('Input names and values as text with the unit, e.g. {"D": "2.5 m", "p1": "8 bar (G)"}. Only values given or confirmed by the user.'),
    }),
  }, async ({ tool, inputs }) => { const r = runTool(tool, inputs); return reply(r.text, !r.ok); });
  return server;
}

const mcp = createMcpHandler(createServer, { responseMode: 'json', allowedOriginHostnames: '*' });

export default {
  fetch(request: Request, env: unknown, ctx: ExecutionContext): Response | Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/mcp') return mcp(request, env, ctx);
    return new Response('AI Connector of https://cheming.site. Add this address with /mcp at the end to your AI app.\n', { status: pathname === '/' ? 200 : 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};

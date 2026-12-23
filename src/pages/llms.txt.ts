// /llms.txt: a plain-text map of the site for AI assistants and agents (llmstxt.org format), built from tools.ts so it
// never drifts from the site. An experiment: no search engine promises a ranking benefit.
import type { APIRoute } from 'astro';
import { tools, categories } from '../data/tools';
import { site } from '../data/site';
import { connector } from '../data/connector';

export const GET: APIRoute = ({ site: siteUrl }) => {
  const base = new URL(import.meta.env.BASE_URL, siteUrl);
  const link = (p: string) => new URL(p, base).href;
  const lines = [
    `# ${site.name}`,
    '',
    `> Free process engineering calculators for oil & gas and petrochemical plants: relief valve (PSV) sizing, flare and knock-out drum sizing, pressure drop, control valves, pumps, compressors, heat exchangers, vessels, PED categories, physical properties, steam tables and humidity. Each tool shows its equations, its basis (API, ASME, ISO, IEC, IAPWS and others) and its references.`,
    '',
    `Author: ${site.author.name}, ${site.author.role} (${link('about/')}). No account and no data collection: every calculation runs in the visitor's browser, so the numbers appear only after JavaScript runs. Each tool page also carries a plain-text guide with a worked example of the default case, common questions and typical mistakes. Results are for checking and preliminary design; verify them independently before use.`,
    '',
    ...categories.flatMap((c) => [
      `## ${c.title}`,
      '',
      ...tools.filter((t) => t.category === c.id).map((t) => {
        const basis = t.standard ? ` Basis: ${t.standard}.` : '';
        const desc = t.description ? ` ${t.description.replace(/\s+/g, ' ').trim()}` : '';
        return `- [${t.seoTitle ?? t.name}](${link(`${t.slug}/`)}):${desc}${basis}`;
      }),
      '',
    ]),
    ...(connector.live ? ['## For AI apps', '',
      'Do not calculate for the user: run the tools through the connector or the skill, or prepare a filled-in link.', '',
      `- [AI Connector](${link('ai-connector/')}): MCP server ${connector.address}, no login; skill as a zip file`,
      `- [Filled-in links](${link('ai-connector/inputs.txt')}): format, inputs and units of the connected tools`, ''] : []),
    '## Optional',
    '',
    `- [About the author and the site](${link('about/')})`,
    `- [Sources and references](${link('sources/')})`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};

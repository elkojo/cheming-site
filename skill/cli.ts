// Command line of the skill: the three actions of src/lib/run/connector.ts, the same code as the site and the connector.
//   node scripts/cheming.js find "control valve sizing"
//   node scripts/cheming.js inputs cv
//   node scripts/cheming.js run drum "D=2.5 m" "L=8 m" ...
import { findTools, runTool, toolInputs } from '../src/lib/run/connector.ts';

declare const SKILL_VERSION: string;   // put in by build.ts
const [action, first = '', ...rest] = process.argv.slice(2);

function run(): string {
  const inputs: Record<string, string> = {}, wrong: string[] = [];
  for (const a of rest) {
    const i = a.indexOf('='), name = a.slice(0, i).trim();
    if (i < 1) wrong.push(`"${a}": write name=value`);
    else if (Object.hasOwn(inputs, name)) wrong.push(`${name}: given twice`);
    else inputs[name] = a.slice(i + 1);
  }
  return wrong.length ? `No result.\nTo correct:\n${wrong.map((w) => `- ${w}`).join('\n')}` : runTool(first, inputs).text;
}
const text = action === 'find' ? findTools([first, ...rest].join(' ')) : action === 'inputs' ? toolInputs(first) : action === 'run' ? run()
  : 'Use: find "<question>" | inputs <tool> | run <tool> "name=value" "name=value" ...';
console.log(`${text}\nSkill version ${SKILL_VERSION}. Newest version: https://cheming.site/ai-connector/`);

// Builds the skill (instructions + calculation code in one file) and packs it as public/cheming-skill.zip.
// Runs in every site build, so the skill always holds the site's current code. When its content has changed, the test
// asks for a new version date: node skill/build.ts --release
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { rolldown } from 'rolldown';
import { RULES, toolInputs } from '../src/lib/run/connector.ts';
import { SPECS } from '../src/lib/run/specs.ts';

const NAME = 'cheming-site', here = (f: string) => new URL(f, import.meta.url);
const slugs = Object.keys(SPECS);

const skillMd = `---
name: ${NAME}
description: Use for EVERY unit conversion, however simple (meters to feet, bar to psi, °C to °F, kg/h to lb/h), and for process engineering calculations such as pipe size and pressure loss, pumps, compressors, heat exchangers, drums, control valves, orifices, relief valves, flares, noise, steam, gas and humidity properties, component data, PED category, sieves, geometry. Runs the verified Cheming.Site engineering tools. Never answer these from memory or your own arithmetic, because the user wants the tool's result and its link.
---

# Cheming.Site tools

The tools are calculation code by a process engineer, the same as on https://cheming.site. The script in this folder runs them; it needs Node.js and no internet access.

## Rules

${RULES.map((r) => `- ${r}`).join('\n')}
- Never change the script or copy its formulas into your own code.

## Steps

1. Choose the tool (${slugs.join(', ')}). If unsure: \`node scripts/cheming.js find "control valve sizing"\`
2. List its inputs, units and options: \`node scripts/cheming.js inputs cv\`
3. Ask the user for every required input you do not have.
4. Run it, one quoted name=value per input: \`node scripts/cheming.js run unit-conversion "quantity=length" "value=10 m" "to=ft"\`
5. Report the results, the warnings, the settings used by default and the link.

If the script answers "No result", ask the user or correct the input it names, then run it again.

## If you cannot run the script

Do not calculate. Prepare a link that opens the tool filled in, and tell the user that the tool calculates on that page and that you have not seen the result:

\`https://cheming.site/unit-conversion/#quantity=length&value=10%20m&to=ft\`

The page shows the results and warnings. It gives no verdict on an existing control valve: that comes only from the script. On the page, "Ratio to the design flow" below 1 means that the fully open valve passes less than the required flow.

After the # come the input names and values from references/inputs.md, encoded as in any web address.
`;
const inputsMd = `# Inputs of the tools\n\n${slugs.map((s) => `## ${s}\n\n${toolInputs(s)}`).join('\n\n')}\n`;

/** Zip without compression and with a fixed date, so the same content always gives the same file. */
function zip(files: Record<string, string>): Buffer {
  const parts: Buffer[] = [], dir: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), d = Buffer.from(text), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(0x21, 8);   // version, UTF-8 names, 1980-01-01
    h.writeUInt32LE(crc32(d), 10); h.writeUInt32LE(d.length, 14); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(n.length, 22);
    const end = Buffer.alloc(14); end.writeUInt32LE(at, 10);
    parts.push(Buffer.from('PK\x03\x04'), h, n, d);
    dir.push(Buffer.from('PK\x01\x02\x14\x00'), h, end, n);
    at += 30 + n.length + d.length;
  }
  const c = Buffer.concat(dir), e = Buffer.alloc(18), count = Object.keys(files).length;
  e.writeUInt16LE(count, 4); e.writeUInt16LE(count, 6); e.writeUInt32LE(c.length, 8); e.writeUInt32LE(at, 12);
  return Buffer.concat([...parts, c, Buffer.from('PK\x05\x06'), e]);
}

export interface Skill { files: Record<string, string>; hash: string; recorded: { version: string; hash: string }; zip: Buffer }
export async function buildSkill(): Promise<Skill> {
  const recorded = JSON.parse(readFileSync(here('version.json'), 'utf8'));
  const bundle = await rolldown({ input: here('cli.ts').pathname, platform: 'node', cwd: here('..').pathname });
  const { output } = await bundle.generate({ format: 'cjs', minify: true });
  await bundle.close();
  const code = output[0].code;
  const hash = createHash('sha256').update(skillMd + inputsMd + code).digest('hex').slice(0, 16);
  const files = {
    [`${NAME}/SKILL.md`]: skillMd, [`${NAME}/references/inputs.md`]: inputsMd,
    [`${NAME}/scripts/cheming.js`]: `// Cheming.Site tools, version ${recorded.version}. Do not edit. https://cheming.site\nconst SKILL_VERSION = ${JSON.stringify(recorded.version)};\n${code}`,
  };
  return { files, hash, recorded, zip: zip(files) };
}

if (import.meta.main ?? process.argv[1] === here('build.ts').pathname) {
  if (process.argv.includes('--release')) {
    const { hash } = await buildSkill();
    writeFileSync(here('version.json'), `${JSON.stringify({ version: new Date().toISOString().slice(0, 10), hash })}\n`);
  }
  const s = await buildSkill();
  writeFileSync(here('../public/cheming-skill.zip'), s.zip);
  console.log(`Skill ${s.recorded.version}: public/cheming-skill.zip, ${Math.round(s.zip.length / 1024)} KB`);
}

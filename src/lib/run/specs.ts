// All connected tools. Only for the AI Connector, the skill and the tests: a tool page loads its own spec, not this list.
import type { ToolSpec } from './spec.ts';
import { compressorSpec } from './compressor.ts';
import { cvSpec } from './cv.ts';
import { drumSpec } from './drum.ts';
import { flareSpec } from './flare.ts';
import { gasSpec } from './gas.ts';
import { geometrySpec } from './geometry.ts';
import { hxSpec } from './heat-exchanger.ts';
import { humiditySpec } from './humidity.ts';
import { kodSpec } from './kod.ts';
import { noiseSpec } from './noise.ts';
import { pedSpec } from './ped.ts';
import { pipeSizeSpec } from './pipe-size.ts';
import { channelSpec, lossSpec } from './pressure-loss.ts';
import { primesSpec } from './primes.ts';
import { propertiesSpec } from './properties.ts';
import { prsSpec } from './prs.ts';
import { psvGasSpec, psvLiquidSpec } from './psv-fire.ts';
import { psvSpec } from './psv.ts';
import { pumpSpec } from './pump.ts';
import { roSpec } from './ro.ts';
import { sieveSpec } from './sieve.ts';
import { steamSpec } from './steam.ts';
import { twoPhaseSpec } from './two-phase.ts';
import { unitsSpec } from './units.ts';

export const SPECS: Record<string, ToolSpec> = Object.fromEntries([drumSpec, cvSpec, unitsSpec, hxSpec, pumpSpec, compressorSpec, pipeSizeSpec, lossSpec, channelSpec, twoPhaseSpec, roSpec, flareSpec, kodSpec, noiseSpec, prsSpec, psvSpec, psvLiquidSpec, psvGasSpec, propertiesSpec, steamSpec, humiditySpec, gasSpec, pedSpec, sieveSpec, geometrySpec, primesSpec].map((s) => [s.slug, s]));

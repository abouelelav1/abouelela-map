/**
 * What each hero brings to a team, written by us from his kit (editorial). It is the experience the draft
 * assistant reasons with; official numbers only break ties.
 *
 * One line per hero: damage, range, peak, then the jobs he does.
 *   damage  P physical · M magic · X both · N little damage
 *   range   m melee · r ranged
 *   peak    1 early · 2 mid · 3 late
 */
export const JOBS = [
  'front', // can stand in front and take the damage
  'engage', // starts a fight
  'aoe', // stops several enemies at once
  'lock', // stops one chosen enemy, hard to dodge
  'cc', // other hard crowd control
  'peel', // keeps a teammate alive
  'heal', // heals or shields the team
  'cleanse', // removes or blocks crowd control for the team
  'burst', // kills a soft target in one combo
  'splash', // area damage that punishes a grouped team
  'dps', // steady damage for objectives and long fights
  'shred', // melts tanks
  'poke', // damage from a safe distance
  'dive', // reaches the back line
  'mobile', // hard to catch
  'push', // takes towers alone
  'carry', // needs protection while he deals the damage
] as const;
export type Job = (typeof JOBS)[number];
export interface Traits {
  damage: 'physical' | 'magic' | 'mixed' | 'low';
  ranged: boolean;
  peak: 1 | 2 | 3;
  jobs: ReadonlySet<Job>;
}

const TABLE = `
tigreal Nm2 front engage aoe cc peel
franco Nm1 front lock engage
chou Pm2 lock cc dive burst mobile peel
balmond Pm1 front dps shred
saber Pm2 lock burst dive
ling Pm3 burst dive mobile push
eudora Mr2 lock burst splash
kagura Mr2 burst poke cc mobile
layla Pr3 dps carry
miya Pr3 dps carry splash
rafaela Nr2 heal peel cc
estes Nr2 heal peel
aamon Mm2 burst dive mobile
akai Nm2 front engage lock aoe peel
aldous Pm3 burst dive push
alice Mm3 front dive cc splash
alpha Pm1 cc dive front burst
alucard Pm2 dive dps
angela Nr2 heal peel lock
argus Pm3 dive dps push shred
arlott Pm2 lock dive cc front
atlas Nm2 front engage aoe cc
aulus Pm3 dps shred push
aurora Mr2 aoe burst splash cc
badang Pm1 lock cc burst
bane Xm2 push splash cc
barats Pm2 front dps lock shred
baxia Mm1 front engage cc mobile
beatrix Pr2 poke burst dps carry
belerick Nm2 front aoe peel engage
benedetta Pm2 dive mobile push cc
brody Pr2 burst poke cc carry
bruno Pr2 dps cc carry
carmilla Mm2 front engage aoe
cecilion Mr3 poke splash cc carry
change Mr2 poke dps splash carry
chip Nm2 front lock engage peel
cici Pm2 dps shred mobile dive
claude Pr3 dps mobile splash
clint Pr2 burst poke cc carry
cyclops Mr2 lock burst
diggie Nr2 cleanse peel cc
dyrroth Pm1 burst dive shred
edith Mm2 front aoe cc dps splash
esmeralda Mm2 front dps dive shred
fanny Pm2 burst dive mobile
faramis Mr2 heal peel splash cc
floryn Nr2 heal peel cc
fredrinn Pm2 front lock cc burst
freya Pm2 cc dive front dps
gatotkaca Mm2 front engage aoe lock cc
gloo Mm2 front aoe dps lock
gord Mr2 poke splash cc carry
granger Pr2 burst poke mobile
grock Pm1 front cc engage
guinevere Mm2 lock cc burst dive
gusion Mm2 burst dive mobile
hanabi Pr3 dps splash carry aoe
hanzo Pm3 burst dive poke
harith Mr3 dps mobile splash
harley Mr2 burst mobile dive
hayabusa Pm2 burst dive mobile push
helcurt Pm2 burst dive
hilda Pm1 front burst cc
hirara Pm2 burst dive mobile
hylos Nm2 front lock aoe cc
irithel Pr3 dps splash mobile
ixia Pr3 dps splash cc carry
jawhead Pm1 lock dive cc
johnson Mm2 front engage aoe cc
joy Mm2 dive mobile splash
julian Mm2 cc dive burst front
kadita Mr2 aoe burst splash dive cc
kaja Mm2 lock peel cc
kalea Pm2 front lock engage heal cc
karina Mm2 burst dive
karrie Pr3 dps shred mobile
khaleed Pm1 front heal cc dive
khufra Nm2 front engage aoe lock peel
kimmy Xr2 poke dps shred
lancelot Pm2 burst dive mobile
lapu-lapu Pm2 splash front dive
leomord Pm2 dive dps mobile
lesley Pr3 poke burst carry
lolita Nm2 front peel aoe engage
lukas Pm2 dive front burst cc
lunox Mr2 dps burst shred
luo-yi Mr2 aoe splash cc
lylia Mr2 poke splash mobile
marcel Nr2 peel aoe engage
martis Pm2 cc dive front dps
masha Pm3 push shred front
mathilda Mr2 heal peel dive mobile
melissa Pr3 dps peel carry
minotaur Nm2 front engage aoe heal peel
minsitthar Pm2 front engage lock aoe
moskov Pr3 dps lock splash carry
nana Mr2 lock poke peel
natalia Pm1 burst dive
natan Mr3 dps shred carry
nolan Pm2 burst dive mobile
novaria Mr2 poke splash
obsidia Pr3 dps shred dive
odette Mr2 aoe splash cc carry
paquito Pm1 burst cc dive
pharsa Mr2 poke splash cc carry
phoveus Mm2 front dive cc splash
popol-and-kupa Pr1 cc push dps lock
roger Pm3 dps shred dive
ruby Pm2 front aoe cc peel
selena Mr1 lock burst dive
silvanna Mm2 lock front dive cc
sora Pm2 dive cc front
sun Pm3 push dps shred
suyou Pm2 dive cc burst mobile
terizla Pm2 front aoe splash cc
thamuz Pm2 front dps dive shred
uranus Mm2 front push
vale Mr2 aoe splash burst cc
valentina Mr2 burst cc dive
valir Mr2 peel poke cc shred
vexana Mr2 lock splash cc
wanwan Pr3 dps mobile carry
x-borg Pm2 front dps shred splash
xavier Mr2 poke lock splash
yi-sun-shin Pm2 burst push mobile
yin Pm2 lock dive burst
yu-zhong Pm2 front dive splash cc
yve Mr2 poke splash aoe peel
zetian Mr2 poke splash cc
zhask Mr2 poke lock dps push
zhuxin Mr2 aoe splash cc peel
zilong Pm3 push dive lock
dori Mr2 aoe burst splash cc
`;

const DAMAGE = { P: 'physical', M: 'magic', X: 'mixed', N: 'low' } as const;

function parse(): Map<string, Traits> {
  const out = new Map<string, Traits>();
  for (const line of TABLE.trim().split('\n')) {
    const [id, code, ...jobs] = line.split(' ');
    out.set(id!, { damage: DAMAGE[code![0] as keyof typeof DAMAGE], ranged: code![1] === 'r', peak: Number(code![2]) as Traits['peak'], jobs: new Set(jobs as Job[]) });
  }
  return out;
}
export const HERO_TRAITS: ReadonlyMap<string, Traits> = parse();

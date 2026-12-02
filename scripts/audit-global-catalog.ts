import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { imageSize } from 'image-size';
import { globalCharacters, characters } from '../src/database/catalog';
import { globalRosterTarget } from '../src/database/franchises';
import { franchiseCompletionReport, validateGlobalCatalog } from '../src/database/globalReport';
import { completionBlockers, isLocalPortraitPath } from '../src/database/profileSchema';

const errors = validateGlobalCatalog();
for (const c of globalCharacters) {
  const p = c.portrait;
  if (!p.localPath) continue;
  if (!isLocalPortraitPath(p.localPath)) {
    errors.push(`Unsafe/nonlocal portrait path ${c.id}`);
    continue;
  }
  const path = resolve('public', p.localPath);
  if (!path.startsWith(resolve('public/assets/portraits') + sep) || !existsSync(path)) {
    errors.push(`Missing portrait file ${c.id}`);
    continue;
  }
  const bytes = readFileSync(path);
  try {
    const actual = imageSize(bytes);
    if (
      actual.width !== p.validation.width ||
      actual.height !== p.validation.height ||
      actual.width < 128 ||
      actual.height < 128
    )
      errors.push(`Portrait dimensions mismatch/too small ${c.id}`);
  } catch {
    errors.push(`Undecodable portrait ${c.id}`);
  }
  if (process.argv.includes('--built')) {
    const built = resolve('dist', p.localPath);
    const sw = existsSync('dist/service-worker.js')
      ? readFileSync('dist/service-worker.js', 'utf8')
      : '';
    if (
      !existsSync(built) ||
      !readFileSync(built).equals(bytes) ||
      !sw.includes(JSON.stringify(p.localPath))
    )
      errors.push(`Portrait missing from offline build ${c.id}`);
  }
  if (createHash('sha256').update(bytes).digest('hex') !== p.validation.sha256)
    errors.push(`Portrait hash mismatch ${c.id}`);
  if (
    !p.license.evidencePath ||
    !p.license.evidencePath.startsWith('docs/asset-permissions/') ||
    p.license.evidencePath.includes('..') ||
    !existsSync(p.license.evidencePath)
  )
    errors.push(`Missing local permission evidence ${c.id}`);
}
const rows = franchiseCompletionReport();
const total = rows.reduce((a, r) => a + r.complete, 0);
const report = `# Global franchise completion report\n\nGenerated from the central catalog by \`npm run audit:catalog -- --write\`. Counts are actual records, not promises of completion.\n\n| Franchise | Legacy adapters | Research only | Identity reviewed | Individual image searches | Cleared portraits | Complete | Shortfall to ${globalRosterTarget.minPerFranchise} |\n|---|---:|---:|---:|---:|---:|---:|---:|\n${rows.map((r) => `| ${r.franchise} | ${r.legacy} | ${r.researchOnly} | ${r.identityReviewed} | ${r.imageSearched} | ${r.portraitComplete} | ${r.complete} | ${r.shortfall} |`).join('\n')}\n\n**${total}/${globalRosterTarget.minimum} minimum fully complete; ${globalCharacters.length} central records; ${characters.length} legacy gameplay adapters.** Other legacy franchises are retained, but do not count toward the nine-franchise target.\n\nIdentity-reviewed means an introduction/cast source was inspected, not a complete biography/ability certification. No franchise is certified below its target. None of the official image candidates currently has established redistribution permission. No external candidates were downloaded or bound to runtime images. Legacy fan art/generic vectors count as zero cleared portraits. Research-only entries have no portrait slots or invented gameplay abilities and are not selectable in games. This report does not certify the independent Anime Ball gate.\n\n## Outstanding blockers by record\n\n${globalCharacters.map((c) => `- **${c.name}** (${c.id}): ${completionBlockers(c).join(', ') || 'none'}`).join('\n')}\n`;
if (process.argv.includes('--write')) writeFileSync('docs/GLOBAL-ROSTER-REPORT.md', report);
console.table(rows);
console.log(
  `${total}/${globalRosterTarget.minimum} complete; ${errors.length} structural errors. Acceptance ${total >= globalRosterTarget.minimum && rows.every((r) => r.complete >= globalRosterTarget.minPerFranchise && r.complete <= globalRosterTarget.maxPerFranchise) ? 'MET' : 'NOT MET'}.`,
);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}
if (
  process.argv.includes('--require-complete') &&
  rows.some(
    (r) =>
      r.complete < globalRosterTarget.minPerFranchise ||
      r.complete > globalRosterTarget.maxPerFranchise,
  )
)
  process.exitCode = 1;

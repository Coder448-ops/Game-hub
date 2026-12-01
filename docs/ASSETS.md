# Asset provenance and readiness

This supersedes the asset manifest for the retired invented-fighter implementation.

- `public/assets/crossover-banner.jpg`: original AI-generated unofficial Gojo/Goku fan illustration created for this rebuild. It is not official promotional material or licensed franchise art.
- `public/assets/{gojo,goku}.png`: original AI-generated unofficial character depictions, chroma-keyed and processed into transparent local sprites. Corresponding `*-portrait.png` files are crops. Source chroma images are workspace scratch assets, not production requirements.
- `public/assets/arena-{dojo,reactor}.jpg`: original generated environment illustrations retained from earlier infrastructure, not character portraits.
- Other 48 character portraits: original metadata-driven SVG compositions in `src/ui/art.ts`. The unused shared manual-combat renderer remains in `src/engine/ArenaRenderer.ts`; it is not used by the spherical Anime Ball mode. They are explicitly labeled as stylized vector art and **do not yet meet the finished bespoke/recognizable-art acceptance gate**.
- Logo and UI icon paths: local original SVG compositions; icon bitmaps are bundled locally.
- Audio: synthesized Web Audio oscillators, no remote or sampled recordings.
- Inter Variable and Outfit Variable: SIL Open Font License 1.1, locally bundled through npm. License notices ship in `public/licenses/` and the production `/licenses/` directory.

Generated fan depictions are not proof of franchise licensing, rights clearance, exclusivity or official endorsement. Character names, designs, franchises and trademarks belong to their respective owners. The source-code MIT license does not grant those rights. Rights clearance is a separate prerequisite for public distribution.

All production art and fonts load from bundled files or local data URIs, not external URLs. Editorial references are optional external links, never runtime gameplay dependencies.

## Spherical Anime Ball milestone

- `public/assets/spheres/{gojo,goku}.svg`: separately authored original unofficial vector fan depictions created in this implementation, not traced/copied promotional images. Face, hair, blindfold/gi-color details are clipped inside a circular silhouette. The selection and match use the same identity-specific sphere texture. No limbs are rendered; rotation follows body angle.
- These two designs are the only admitted sphere artwork. The other 48 legacy catalog portraits do not count toward the requested 210–270 spherical identities. Human recognizability and final art/animation acceptance remain open.
- `matter-js`: MIT-licensed physics dependency bundled locally; its npm package includes the license. No external physics service is used.

## Nine-franchise global portrait gate

See [mandatory per-character workflow](GLOBAL-DATABASE.md#mandatory-image-workflow--per-character) and [current counts](GLOBAL-ROSTER-REPORT.md). Candidate URLs live only in research provenance; they are not runtime portrait sources. There are currently **zero approved portraits and no downloaded external candidates**. The source-code MIT license does not extend to any third-party franchise art. A future approved image must have a local file, individually inspected assignment/quality, SHA-256, dimensions, attribution and a permission-evidence file under `docs/asset-permissions/`; the catalog audit checks the filesystem/build rather than trusting a URL. Research-only dossiers intentionally render no image or synthetic portrait slot.

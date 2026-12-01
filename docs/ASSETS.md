# Asset provenance and readiness

This supersedes the asset manifest for the retired invented-fighter implementation.

- `public/assets/crossover-banner.jpg`: original AI-generated unofficial Gojo/Goku fan illustration created for this rebuild. It is not official promotional material or licensed franchise art.
- `public/assets/{gojo,goku}.png`: original AI-generated unofficial character depictions, chroma-keyed and processed into transparent local sprites. Corresponding `*-portrait.png` files are crops. Source chroma images are workspace scratch assets, not production requirements.
- `public/assets/arena-{dojo,reactor}.jpg`: original generated environment illustrations retained from earlier infrastructure, not character portraits.
- Other 48 character portraits: original metadata-driven SVG compositions in `src/ui/art.ts`. In-game bodies are vector compositions in `src/engine/ArenaRenderer.ts`. They are explicitly labeled as stylized vector art and **do not yet meet the finished bespoke/recognizable-art acceptance gate**.
- Logo and UI icon paths: local original SVG compositions; icon bitmaps are bundled locally.
- Audio: synthesized Web Audio oscillators, no remote or sampled recordings.
- Inter Variable and Outfit Variable: SIL Open Font License 1.1, locally bundled through npm. License notices ship in `public/licenses/` and the production `/licenses/` directory.

Generated fan depictions are not proof of franchise licensing, rights clearance, exclusivity or official endorsement. Character names, designs, franchises and trademarks belong to their respective owners. The source-code MIT license does not grant those rights. Rights clearance is a separate prerequisite for public distribution.

All production art and fonts load from bundled files or local data URIs, not external URLs. Editorial references are optional external links, never runtime gameplay dependencies.

// margin-replay task (2026-12-17): the canonical configurations the CLI replays, read from the same sealed records the CLI
// resolves them from (src/vg-l0-risk-metrics/subjects.ts auditSubjects; src/gdx-emergency-overlay/portfolio.ts
// overlayPortfolios), with their identities. Read-only; prints JSON. Run from the repository root:
//   node --no-maglev --experimental-transform-types docs/integrations/2026-12-17-margin-replay/scripts/dump-configuration.ts
import { auditSubjects } from '../../../../src/vg-l0-risk-metrics/subjects.ts';
import { overlayPortfolios, studyRowFigures } from '../../../../src/gdx-emergency-overlay/portfolio.ts';
import { chronology, economics } from '../../../../src/vg-d1-growth-joint/context.ts';
import { cfgId } from '../../../../src/vg-l0-full-joint/space.ts';
import { vOptions } from '../../../../src/vg-l0-full-joint/nl0.ts';
import { IDENTITIES, resolveVariant } from '../../../../tools/margin-replay/run.ts';

const s = auditSubjects().find((x) => x.key === 'N/original')!;
const p = overlayPortfolios().find((x) => x.key === 'N/emergency')!;
const strip = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'function' ? undefined : v)));

console.log(
  JSON.stringify(
    {
      kind: 'margin-replay canonical configurations',
      identities: IDENTITIES,
      resolved: {
        'N/original': (({ run: _r, ...v }) => strip(v))(resolveVariant('N/original')),
        'N/emergency': (({ run: _r, ...v }) => strip(v))(resolveVariant('N/emergency'))
      },
      economics,
      chronology,
      'N/original': {
        id: cfgId(s.cfg!),
        label: s.label,
        provenance: s.provenance,
        evaluationOptions: vOptions,
        cfg: strip(s.cfg),
        sealedTarget: s.target
      },
      'N/emergency': {
        id: p.id,
        baseId: cfgId(p.base.cfg!),
        label: p.label,
        status: p.status,
        provenance: p.provenance,
        overlay: strip(p.overlay),
        studyRow: strip(p.studyRow),
        studyRowFigures: strip(studyRowFigures())
      }
    },
    null,
    1
  )
);

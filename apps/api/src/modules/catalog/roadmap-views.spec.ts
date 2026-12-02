import type { Roadmap } from '@hub/content';
import { EMPTY_ROADMAP, toRoadmapView, type RoadmapCatalogTrack } from './roadmap-views';

const docker: RoadmapCatalogTrack = {
  slug: 'docker-basics',
  title: 'Docker và Compose cơ bản',
  summary: 'Từ con số 0',
  level: 'beginner',
  estHours: 8,
  status: 'active',
  modules: [
    {
      slug: 'compose',
      title: 'Docker Compose',
      summary: 'Nhiều service',
      position: 5,
      status: 'active',
    },
    { slug: 'old', title: 'Chương cũ', summary: null, position: 9, status: 'archived' },
  ],
};
const archived: RoadmapCatalogTrack = {
  ...docker,
  slug: 'legacy',
  title: 'Track cũ',
  status: 'archived',
};

const node = (id: string, extra: Partial<Roadmap['nodes'][number]> = {}) => ({
  id,
  lane: 'devops',
  title: null,
  summary: null,
  track: null,
  module: null,
  planned: false,
  row: 0,
  ...extra,
});

const stored: Roadmap = {
  lanes: [
    { id: 'devops', title: 'DevOps', summary: null },
    { id: 'empty', title: 'Trống', summary: null },
  ],
  nodes: [
    node('git', { title: 'Git và GitHub', planned: true }),
    node('docker', { track: 'docker-basics', row: 1 }),
    node('compose', { track: 'docker-basics', module: 'compose', row: 2, title: 'Compose' }),
    node('old', { track: 'docker-basics', module: 'old', row: 3 }),
    node('legacy', { track: 'legacy', row: 4 }),
  ],
  edges: [{ from: 'git', to: 'docker', kind: 'prerequisite' }],
};

describe('toRoadmapView', () => {
  const view = toRoadmapView(stored, [docker, archived]);
  const byId = Object.fromEntries(view.nodes.map((n) => [n.id, n]));

  it('fills a track node from the catalog, with its link', () => {
    expect(byId.docker).toMatchObject({
      kind: 'track',
      title: 'Docker và Compose cơ bản',
      summary: 'Từ con số 0',
      href: '/tracks/docker-basics',
      level: 'beginner',
      estHours: 8,
    });
  });

  it('links a chapter node to its anchor on the track page; the file title wins', () => {
    expect(byId.compose).toMatchObject({
      kind: 'module',
      title: 'Compose',
      summary: 'Nhiều service',
      trackTitle: 'Docker và Compose cơ bản',
      modulePosition: 5,
      href: '/tracks/docker-basics#module-compose',
    });
  });

  it('shows planned topics and archived tracks or chapters without a link', () => {
    expect(byId.git).toMatchObject({ kind: 'planned', title: 'Git và GitHub', href: null });
    expect(byId.old).toMatchObject({ kind: 'planned', title: 'Chương cũ', href: null });
    expect(byId.legacy).toMatchObject({ kind: 'planned', title: 'Track cũ', href: null });
  });

  it('drops lanes without nodes and counts the rows', () => {
    expect(view.lanes.map((l) => l.id)).toEqual(['devops']);
    expect(view.rows).toBe(5);
    expect(view.edges).toEqual(stored.edges);
  });

  it('is empty when no published version has a map yet', () => {
    expect(toRoadmapView(null, [docker])).toEqual(EMPTY_ROADMAP);
  });
});

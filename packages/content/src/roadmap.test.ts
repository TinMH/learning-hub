import { describe, expect, it } from 'vitest';
import { assignRows, buildRoadmap, findCycle, type RoadmapNode } from './roadmap';
import type { TrackNode } from './types';

function track(slug: string, extra: Partial<TrackNode> = {}): TrackNode {
  return {
    uid: `00000000-0000-4000-8000-${String(slug.length).padStart(12, '0')}`,
    slug,
    title: slug,
    summary: 's',
    language: 'vi',
    level: 'beginner',
    estHours: null,
    tags: [],
    position: 0,
    status: 'active',
    outcomes: ['o'],
    maintainers: ['github:x'],
    license: 'MIT',
    starterRepo: null,
    prerequisites: [],
    setupMd: null,
    resourcesMd: null,
    glossary: null,
    downloads: null,
    sourcePath: `tracks/${slug}/track.yaml`,
    hash: 'h',
    modules: [
      {
        uid: 'u',
        slug: 'compose',
        title: 'Compose',
        summary: null,
        position: 1,
        sourcePath: 'm',
        hash: 'h',
        lessons: [],
        exercises: [],
      },
    ],
    ...extra,
  };
}

const TRACKS = [
  track('github-actions-basics', { position: 10 }),
  track('docker-basics', { position: 20 }),
  track('docker-intermediate', { position: 30 }),
  track('sql-30-days', { position: 5 }),
];

const FILE = `
lanes:
  - { id: devops, title: "Git, CI/CD và Docker" }
  - { id: data, title: "Dữ liệu" }
nodes:
  - { id: git, lane: devops, title: "Git và GitHub", planned: true }
  - { id: actions, lane: devops, track: github-actions-basics }
  - { id: docker, lane: devops, track: docker-basics }
  - { id: compose, lane: devops, track: docker-basics, module: compose, title: "Compose" }
  - { id: docker-adv, lane: devops, track: docker-intermediate }
  - { id: sql, lane: data, track: sql-30-days }
edges:
  - { from: git, to: actions, kind: prerequisite }
  - { from: actions, to: docker, kind: next }
  - { from: docker, to: docker-adv, kind: next }
  - { from: git, to: sql, kind: optional }
`;

function messages(text: string | null, tracks = TRACKS): string[] {
  return buildRoadmap(text, tracks).issues.map((i) => `${i.path}: ${i.message}`);
}

function rowsOf(text: string | null, tracks = TRACKS): Record<string, number> {
  const { roadmap, issues } = buildRoadmap(text, tracks);
  expect(issues).toEqual([]);
  return Object.fromEntries(roadmap!.nodes.map((n) => [n.id, n.row]));
}

describe('buildRoadmap', () => {
  it('resolves a valid file: nodes, edges and rows from the edges and lanes', () => {
    const { roadmap, issues } = buildRoadmap(FILE, TRACKS);
    expect(issues).toEqual([]);
    expect(roadmap!.lanes.map((l) => l.id)).toEqual(['devops', 'data']);
    expect(roadmap!.nodes.find((n) => n.id === 'compose')).toMatchObject({
      track: 'docker-basics',
      module: 'compose',
      title: 'Compose',
      planned: false,
    });
    expect(rowsOf(FILE)).toEqual({
      git: 0,
      actions: 1,
      docker: 2,
      // same lane, no edge into it: the row after the node above it
      compose: 3,
      'docker-adv': 4,
      sql: 1,
    });
  });

  it('adds active tracks the file does not place to the lane "other", in catalog order', () => {
    const file = FILE.replace(/ {2}- \{ id: sql,.*\n/, '').replace(
      / {2}- \{ from: git, to: sql.*\n/,
      '',
    );
    const extra = [
      ...TRACKS,
      track('discord', { position: 1 }),
      track('old', { status: 'archived' }),
    ];
    const { roadmap, issues } = buildRoadmap(file, extra);
    expect(issues).toEqual([]);
    expect(roadmap!.lanes.at(-1)).toEqual({ id: 'other', title: 'Lộ trình khác', summary: null });
    const other = roadmap!.nodes.filter((n) => n.lane === 'other');
    // archived tracks are never added
    expect(other.map((n) => [n.id, n.row])).toEqual([
      ['discord', 0],
      ['sql-30-days', 1],
    ]);
  });

  it('uses a lane "other" the file defines, so it can be named', () => {
    const file = FILE.replace('lanes:\n', 'lanes:\n  - { id: other, title: "Thêm" }\n').replace(
      / {2}- \{ id: sql,.*\n/,
      '',
    );
    const { roadmap } = buildRoadmap(file.replace(/ {2}- \{ from: git, to: sql.*\n/, ''), TRACKS);
    expect(roadmap!.lanes.filter((l) => l.id === 'other')).toEqual([
      { id: 'other', title: 'Thêm', summary: null },
    ]);
  });

  it('without roadmap.yaml puts every active track in one lane, linked by prerequisites', () => {
    const tracks = [
      track('docker-basics', { position: 2 }),
      track('docker-intermediate', { position: 3, prerequisites: ['docker-basics'] }),
      track('sql-30-days', { position: 1 }),
    ];
    const { roadmap, issues } = buildRoadmap(null, tracks);
    expect(issues).toEqual([]);
    expect(roadmap!.lanes).toEqual([{ id: 'other', title: 'Các lộ trình', summary: null }]);
    expect(roadmap!.edges).toEqual([
      { from: 'docker-basics', to: 'docker-intermediate', kind: 'prerequisite' },
    ]);
    expect(rowsOf(null, tracks)).toEqual({
      'sql-30-days': 0,
      'docker-basics': 1,
      'docker-intermediate': 2,
    });
  });

  it('turns track.yaml prerequisites into edges, unless the file already links the pair', () => {
    const tracks = TRACKS.map((t) =>
      t.slug === 'docker-intermediate'
        ? { ...t, prerequisites: ['docker-basics', 'github-actions-basics'] }
        : t,
    );
    const { roadmap } = buildRoadmap(FILE, tracks);
    expect(roadmap!.edges.filter((e) => e.to === 'docker-adv')).toEqual([
      { from: 'docker', to: 'docker-adv', kind: 'next' },
      { from: 'actions', to: 'docker-adv', kind: 'prerequisite' },
    ]);
  });

  it('reports a track prerequisite that is not another track', () => {
    const tracks = [...TRACKS, track('x', { prerequisites: ['nope', 'x'] })];
    expect(messages(FILE, tracks)).toEqual([
      'tracks/x/track.yaml: prerequisites: "nope" is not another track in the registry',
      'tracks/x/track.yaml: prerequisites: "x" is not another track in the registry',
    ]);
  });

  it.each([
    [
      'unknown track',
      FILE.replace('track: sql-30-days', 'track: sql'),
      'track "sql" is not in the registry',
    ],
    [
      'unknown module',
      FILE.replace('module: compose', 'module: swarm'),
      'has no module with slug "swarm"',
    ],
    ['unknown lane', FILE.replace('lane: data', 'lane: ops'), 'lane "ops" is not in lanes'],
    ['duplicate node', FILE.replace('id: sql,', 'id: git,'), 'node "git" is listed twice'],
    [
      'two whole-track nodes',
      FILE.replace('track: sql-30-days', 'track: docker-basics'),
      'already has node "docker"',
    ],
    [
      'planned without title',
      FILE.replace('title: "Git và GitHub", ', ''),
      'a planned topic needs a title',
    ],
    [
      'planned with a track',
      FILE.replace('planned: true', 'planned: true, track: sql-30-days'),
      'a planned topic has no track',
    ],
    ['no track, not planned', FILE.replace(', planned: true', ''), 'set planned: true'],
    ['edge to a missing node', FILE.replace('to: sql,', 'to: mysql,'), 'no node "mysql"'],
    [
      'edge to itself',
      FILE.replace('from: git, to: sql', 'from: sql, to: sql'),
      'cannot lead to itself',
    ],
    [
      'pair linked twice',
      FILE.replace('from: git, to: sql', 'from: docker, to: actions'),
      'already linked',
    ],
    ['bad kind', FILE.replace('kind: optional', 'kind: maybe'), 'edges.3.kind'],
    ['unknown key', FILE.replace('planned: true', 'planned: true, color: red'), 'Unrecognized key'],
    ['invalid YAML', 'lanes: [', 'invalid YAML'],
  ])('reports %s', (_name, text, fragment) => {
    const found = messages(text);
    expect(
      found.some((m) => m.startsWith('roadmap.yaml: ') && m.includes(fragment)),
      found.join('\n'),
    ).toBe(true);
    expect(buildRoadmap(text, TRACKS).roadmap).toBeNull();
  });

  it('reports a loop in the edges', () => {
    const text = FILE.replace(
      'from: git, to: sql, kind: optional',
      'from: docker-adv, to: git, kind: next',
    );
    expect(messages(text)).toEqual([
      'roadmap.yaml: edges form a loop: git → actions → docker → docker-adv → git. The map must read in one direction.',
    ]);
  });
});

describe('findCycle', () => {
  it('returns null for a DAG', () => {
    expect(findCycle([{ id: 'a' }, { id: 'b' }], [{ from: 'a', to: 'b' }])).toBeNull();
  });
});

describe('assignRows', () => {
  const node = (id: string, lane: string): RoadmapNode => ({
    id,
    lane,
    title: null,
    summary: null,
    track: null,
    module: null,
    planned: true,
    row: 9,
  });

  it('keeps every edge pointing down after a lane pushes a node down', () => {
    // lane L: a, b (b pushed below a); edge b → c in another lane, so c moves with it
    const nodes = [node('a', 'L'), node('b', 'L'), node('c', 'M')];
    assignRows(nodes, [{ from: 'b', to: 'c' }]);
    expect(nodes.map((n) => n.row)).toEqual([0, 1, 2]);
  });
});

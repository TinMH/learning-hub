import type { OutlineItem } from '../catalog/catalog.reader';
import type { ItemStatuses } from './progress';
import { roadmapProgress, type EnrolledTrack } from './roadmap-progress';

const item = (
  id: string,
  moduleSlug: string,
  kind: 'lesson' | 'exercise' = 'lesson',
): OutlineItem => ({ kind, id, title: id, moduleSlug });

const ITEMS = [
  item('l1', 'images'),
  item('l2', 'images'),
  item('l3', 'compose'),
  item('e1', 'compose', 'exercise'),
];

function statuses(doneLessons: string[], doneExercises: string[] = []): ItemStatuses {
  return {
    lessons: new Map(doneLessons.map((id) => [id, 'completed' as const])),
    exercises: new Map(doneExercises.map((id) => [id, 'completed' as const])),
  };
}

const enrolled = (slug: string, extra: Partial<EnrolledTrack> = {}): EnrolledTrack => ({
  slug,
  stored: 'active',
  enrolledAt: new Date('2026-11-01T00:00:00Z'),
  items: ITEMS,
  statuses: statuses([]),
  ...extra,
});

const NODES = [
  { id: 'git', kind: 'planned' as const, trackSlug: null, moduleSlug: null },
  { id: 'docker', kind: 'track' as const, trackSlug: 'docker-basics', moduleSlug: null },
  { id: 'images', kind: 'module' as const, trackSlug: 'docker-basics', moduleSlug: 'images' },
  { id: 'compose', kind: 'module' as const, trackSlug: 'docker-basics', moduleSlug: 'compose' },
  { id: 'sql', kind: 'track' as const, trackSlug: 'sql-30-days', moduleSlug: null },
];

describe('roadmapProgress', () => {
  it('leaves out planned nodes and tracks the member is not enrolled in', () => {
    expect(roadmapProgress(NODES, [])).toEqual({ nodes: {}, current: null });
  });

  it('marks an enrolled track in progress and its chapters by their own items', () => {
    const result = roadmapProgress(NODES, [
      enrolled('docker-basics', { statuses: statuses(['l1', 'l2', 'l3']) }),
    ]);
    expect(result.nodes).toEqual({
      docker: { status: 'in_progress', percent: 75, items: { done: 3, total: 4 } },
      images: { status: 'done', percent: 100, items: { done: 2, total: 2 } },
      compose: { status: 'in_progress', percent: 50, items: { done: 1, total: 2 } },
    });
    expect(result.current).toEqual({
      nodeId: 'docker',
      next: { kind: 'exercise', id: 'e1', title: 'e1' },
    });
  });

  it('counts a track as in progress from the day of enrolling, its chapters not yet', () => {
    const fresh = roadmapProgress(NODES, [enrolled('docker-basics')]);
    expect(fresh.nodes.docker.status).toBe('in_progress');
    expect(fresh.nodes.images).toEqual({
      status: 'not_started',
      percent: 0,
      items: { done: 0, total: 2 },
    });
  });

  it('keeps a completed enrollment done after new lessons are published', () => {
    const result = roadmapProgress(NODES, [enrolled('docker-basics', { stored: 'completed' })]);
    expect(result.nodes.docker).toEqual({
      status: 'done',
      percent: 100,
      items: { done: 0, total: 4 },
    });
    expect(result.current).toBeNull();
  });

  it('is done when every item is done, before the enrollment row is updated', () => {
    const all = statuses(['l1', 'l2', 'l3'], ['e1']);
    const result = roadmapProgress(NODES, [enrolled('docker-basics', { statuses: all })]);
    expect(result.nodes.docker.status).toBe('done');
  });

  it('points "Bạn đang ở" at the most recent active enrollment', () => {
    const result = roadmapProgress(NODES, [
      enrolled('docker-basics', { enrolledAt: new Date('2026-11-01T00:00:00Z') }),
      enrolled('sql-30-days', { enrolledAt: new Date('2026-11-20T00:00:00Z') }),
    ]);
    expect(result.current?.nodeId).toBe('sql');
  });

  it('never counts a chapter with no items as done', () => {
    const nodes = [
      { id: 'empty', kind: 'module' as const, trackSlug: 'docker-basics', moduleSlug: 'none' },
    ];
    expect(roadmapProgress(nodes, [enrolled('docker-basics')]).nodes.empty).toEqual({
      status: 'not_started',
      percent: 0,
      items: { done: 0, total: 0 },
    });
  });
});

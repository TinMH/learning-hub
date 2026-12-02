import type {
  MyRoadmapProgress,
  ProgressCount,
  RoadmapNodeProgress,
  RoadmapNodeView,
} from '@hub/shared';
import type { OutlineItem } from '../catalog/catalog.reader';
import {
  enrollmentStatus,
  isAllDone,
  isItemDone,
  percentOf,
  summarize,
  type ItemStatuses,
} from './progress';

/** One enrollment of the member, with the items of its track and their statuses. */
export interface EnrolledTrack {
  slug: string;
  /** enrollments.status: active | completed */
  stored: string;
  enrolledAt: Date;
  items: OutlineItem[];
  statuses: ItemStatuses;
}

/**
 * The member's place on "Bản đồ học" (learning-hub#187), with the same rules as the dashboard:
 * - a track node is done when its enrollment is (enrollmentStatus: once completed it stays
 *   completed), otherwise in progress from the day of enrolling, with the track's percent;
 * - a chapter node counts the lessons and exercises of that chapter: done when all are
 *   done, in progress once one is;
 * - planned nodes and nodes of tracks without an enrollment are left out (= not started).
 * "Bạn đang ở" is the track node of the most recent active enrollment on the map.
 */
export function roadmapProgress(
  nodes: readonly Pick<RoadmapNodeView, 'id' | 'kind' | 'trackSlug' | 'moduleSlug'>[],
  enrolled: readonly EnrolledTrack[],
): MyRoadmapProgress {
  const bySlug = new Map(enrolled.map((e) => [e.slug, e]));
  const result: MyRoadmapProgress = { nodes: {}, current: null };
  let currentAt = -Infinity;

  for (const node of nodes) {
    const track = node.trackSlug ? bySlug.get(node.trackSlug) : undefined;
    if (!track || node.kind === 'planned') continue;

    if (node.kind === 'track') {
      const summary = summarize(track.items, track.statuses);
      const items = sum(summary.lessons, summary.exercises);
      const done =
        enrollmentStatus(track.stored, isAllDone(summary.lessons, summary.exercises)) ===
        'completed';
      result.nodes[node.id] = done
        ? { status: 'done', percent: 100, items }
        : { status: 'in_progress', percent: summary.percent, items };
      if (!done && track.enrolledAt.getTime() > currentAt) {
        currentAt = track.enrolledAt.getTime();
        result.current = { nodeId: node.id, next: summary.next };
      }
      continue;
    }

    result.nodes[node.id] = chapterProgress(
      track.items.filter((i) => i.moduleSlug === node.moduleSlug),
      track.statuses,
    );
  }
  return result;
}

const NONE: ProgressCount = { done: 0, total: 0 };

function chapterProgress(items: OutlineItem[], statuses: ItemStatuses): RoadmapNodeProgress {
  const count: ProgressCount = { done: 0, total: items.length };
  for (const item of items) if (isItemDone(item, statuses)) count.done += 1;
  if (isAllDone(count, NONE)) return { status: 'done', percent: 100, items: count };
  return {
    status: count.done > 0 ? 'in_progress' : 'not_started',
    percent: percentOf(count, NONE),
    items: count,
  };
}

function sum(a: ProgressCount, b: ProgressCount): ProgressCount {
  return { done: a.done + b.done, total: a.total + b.total };
}

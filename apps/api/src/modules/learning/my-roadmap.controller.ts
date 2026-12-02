import { Controller, Get, Injectable } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { MyRoadmapProgress } from '@hub/shared';
import { AuthUser, CurrentUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import { CatalogReader } from '../catalog/catalog.reader';
import { CatalogService } from '../catalog/catalog.service';
import { EnrollmentRepository } from './enrollment.repository';
import { ProgressService } from './progress.service';
import { roadmapProgress, type EnrolledTrack } from './roadmap-progress';

/**
 * Loads what roadmapProgress needs: the map, and items + statuses of each enrollment on it.
 * Read-only: storing a completion stays with EnrollmentService (dashboard, events).
 */
@Injectable()
export class MyRoadmapService {
  constructor(
    private readonly catalog: CatalogService,
    private readonly reader: CatalogReader,
    private readonly enrollments: EnrollmentRepository,
    private readonly progress: ProgressService,
  ) {}

  async mine(userId: string): Promise<MyRoadmapProgress> {
    const [map, rows] = await Promise.all([
      this.catalog.getRoadmap(),
      this.enrollments.listVisible(userId),
    ]);
    const onMap = new Set(map.nodes.map((n) => n.trackSlug).filter(Boolean));
    const enrolled: EnrolledTrack[] = [];
    for (const row of rows) {
      const outline = await this.outlineOrNull(row.trackId);
      if (!outline || !onMap.has(outline.slug)) continue;
      enrolled.push({
        slug: outline.slug,
        stored: row.status,
        enrolledAt: row.enrolledAt,
        items: outline.items,
        statuses: await this.progress.statusesFor(userId, outline),
      });
    }
    return roadmapProgress(map.nodes, enrolled);
  }

  /** An archived track has no active outline: it is not on the map as a link either. */
  private async outlineOrNull(trackId: string) {
    try {
      return await this.reader.trackOutline({ id: trackId });
    } catch (error) {
      if (error instanceof DomainError && error.code === 'NOT_FOUND') return null;
      throw error;
    }
  }
}

/** The signed-in member's place on "Bản đồ học" (learning-hub#187). The map: GET /roadmap. */
@ApiTags('learning')
@Controller('me/roadmap')
export class MyRoadmapController {
  constructor(private readonly roadmap: MyRoadmapService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.roadmap.mine(user.id).then((data) => ({ data }));
  }
}

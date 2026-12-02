import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth.decorators';
import { CatalogService } from './catalog.service';

/**
 * "Bản đồ học" (learning-hub#187): the map of topics across tracks. Public like the track
 * list (learning-hub#165): titles, summaries and links only, no member data. The signed-in
 * member's place on it is GET /me/roadmap (learning module).
 */
@ApiTags('catalog')
@Public()
@Controller('roadmap')
export class RoadmapController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  get() {
    return this.catalog.getRoadmap().then((data) => ({ data }));
  }
}

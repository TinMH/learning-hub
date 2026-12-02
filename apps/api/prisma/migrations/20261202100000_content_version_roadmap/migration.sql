-- Learning map, "Bản đồ học" (CONTENT-SPECIFICATION §3.11, learning-hub#187).
-- content_versions.roadmap: the map resolved from roadmap.yaml of the registry and the tracks
--   at that commit ({ lanes, nodes, edges }, see @hub/content Roadmap). Written on sync and
--   again on publish, so the live map is the one of the published version and a rollback
--   brings its map back. NULL for versions synced before this column: publishing the live
--   version again ("apply again", learning-hub#175) fills it.

-- AlterTable
ALTER TABLE "content_versions" ADD COLUMN     "roadmap" JSONB;

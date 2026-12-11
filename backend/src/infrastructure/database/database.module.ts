import { Global, Module } from '@nestjs/common';
import { InMemoryDatabase } from './in-memory/in-memory-database';
import { SeedService } from './seed/seed.service';

/**
 * Data infrastructure. Today: the in-memory store + demo seed.
 * Phase 8 adds PrismaService here, and each feature module picks its in-memory or
 * Prisma repository from DATA_SOURCE, without changing any service.
 */
@Global()
@Module({
  providers: [InMemoryDatabase, SeedService],
  exports: [InMemoryDatabase, SeedService],
})
export class DatabaseModule {}

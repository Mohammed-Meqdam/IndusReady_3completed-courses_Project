import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { CATEGORIES_REPOSITORY } from './repositories/categories.repository';
import { InMemoryCategoriesRepository } from './repositories/in-memory-categories.repository';

@Module({
  controllers: [CategoriesController],
  providers: [
    CategoriesService,
    { provide: CATEGORIES_REPOSITORY, useClass: InMemoryCategoriesRepository },
  ],
  exports: [CategoriesService],
})
export class CategoriesModule {}

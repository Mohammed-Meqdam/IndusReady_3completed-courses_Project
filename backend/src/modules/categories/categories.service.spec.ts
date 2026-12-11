import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEventsPublisher } from '@infrastructure/events/domain-events.publisher';
import { DomainEvent } from '@shared/events';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import { CategoryType } from '@shared/constants';
import { CategoriesService, slugify } from './categories.service';
import { InMemoryCategoriesRepository } from './repositories/in-memory-categories.repository';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let emitted: { name: string; payload: unknown }[];

  beforeEach(() => {
    emitted = [];
    const emitter = new EventEmitter2();
    emitter.onAny((name, payload) => emitted.push({ name: String(name), payload }));
    service = new CategoriesService(
      new InMemoryCategoriesRepository(new InMemoryDatabase()),
      new DomainEventsPublisher(emitter),
    );
  });

  it('slugifies names, keeping C++/C# distinct', () => {
    expect(slugify('  Software Engineering ')).toBe('software-engineering');
    expect(slugify('Node.js')).toBe('node-js');
    expect(slugify('C++')).toBe('c-plus-plus');
    expect(slugify('C#')).toBe('c-sharp');
    expect(slugify('Économie')).toBe('economie');
  });

  it('rejects a duplicate name within a type (case-insensitive), but allows it in another type', async () => {
    await service.create(CategoryType.SKILL, 'Python');
    await expect(service.create(CategoryType.SKILL, 'python ')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(service.create(CategoryType.FOCUS_DOMAIN, 'Python')).resolves.toBeDefined();
  });

  it('hides deactivated categories from the public list', async () => {
    const c = await service.create(CategoryType.SKILL, 'Flash');
    await service.update(c.id, { isActive: false });
    const list = await service.list({ type: CategoryType.SKILL, page: 1, limit: 20 });
    expect(list.items).toHaveLength(0);
  });

  it('requireActive accepts active categories of the right type only', async () => {
    const skill = await service.create(CategoryType.SKILL, 'SQL');
    const domain = await service.create(CategoryType.FOCUS_DOMAIN, 'Data Science');
    const old = await service.create(CategoryType.SKILL, 'COBOL');
    await service.update(old.id, { isActive: false });

    await expect(
      service.requireActive([skill.id, skill.id], CategoryType.SKILL, 'skillIds'),
    ).resolves.toHaveLength(1);
    await expect(
      service.requireActive([skill.id, domain.id, old.id], CategoryType.SKILL, 'skillIds'),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [
        { field: 'skillIds', message: expect.stringContaining(domain.id) },
        { field: 'skillIds', message: expect.stringContaining(old.id) },
      ],
    });
  });

  it('emits audited events with the acting admin for every change (BR-06)', async () => {
    const created = await service.create(CategoryType.SKILL, ' Rust ', 'admin-1');
    await service.update(created.id, { isActive: false }, 'admin-1');
    expect(emitted).toEqual([
      {
        name: DomainEvent.CATEGORY_CREATED,
        payload: expect.objectContaining({
          categoryId: created.id,
          type: 'SKILL',
          name: 'Rust',
          actorId: 'admin-1',
        }) as unknown,
      },
      {
        name: DomainEvent.CATEGORY_UPDATED,
        payload: expect.objectContaining({
          categoryId: created.id,
          isActive: false,
          actorId: 'admin-1',
        }) as unknown,
      },
    ]);
    expect(emitted[1].payload).not.toHaveProperty('name');
  });
});

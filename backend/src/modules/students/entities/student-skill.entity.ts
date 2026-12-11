import { BaseEntity } from '@shared/interfaces';

/** Student <-> SKILL category. Unique (studentUserId, skillId). */
export interface StudentSkill extends BaseEntity {
  studentUserId: string;
  skillId: string;
}

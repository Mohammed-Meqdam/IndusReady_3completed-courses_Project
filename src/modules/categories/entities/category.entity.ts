import { CategoryType } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

export interface Category extends BaseEntity {
  type: CategoryType;
  name: string;
  /** URL-safe key, unique per type (e.g. 'software-engineering'). */
  slug: string;
  /**
   * Deactivated instead of deleted: students and listings may reference it, so a
   * delete would break their data. Inactive categories are hidden from lists and
   * can't be newly selected.
   */
  isActive: boolean;
}

import { AppError } from '@common/errors';
import {
  APPLICATION_TRANSITIONS,
  ApplicationStatus,
  OPPORTUNITY_TRANSITIONS,
  OpportunityStatus,
  Role,
  TransitionMap,
} from '@shared/constants';
import { allowedTransitions, assertTransition, canTransition } from './transition.util';

describe('status transitions', () => {
  describe('applications', () => {
    it('lets a company move SUBMITTED -> UNDER_REVIEW -> SHORTLISTED -> SELECTED', () => {
      expect(
        canTransition(APPLICATION_TRANSITIONS, 'SUBMITTED', 'UNDER_REVIEW', Role.COMPANY),
      ).toBe(true);
      expect(
        canTransition(APPLICATION_TRANSITIONS, 'UNDER_REVIEW', 'SHORTLISTED', Role.COMPANY),
      ).toBe(true);
      expect(canTransition(APPLICATION_TRANSITIONS, 'SHORTLISTED', 'SELECTED', Role.COMPANY)).toBe(
        true,
      );
    });

    it('lets only the student withdraw', () => {
      expect(canTransition(APPLICATION_TRANSITIONS, 'SUBMITTED', 'WITHDRAWN', Role.STUDENT)).toBe(
        true,
      );
      expect(canTransition(APPLICATION_TRANSITIONS, 'SUBMITTED', 'WITHDRAWN', Role.COMPANY)).toBe(
        false,
      );
    });

    it('does not let a student change review statuses', () => {
      expect(canTransition(APPLICATION_TRANSITIONS, 'SUBMITTED', 'SELECTED', Role.STUDENT)).toBe(
        false,
      );
    });

    it.each<ApplicationStatus>(['REJECTED', 'SELECTED', 'WITHDRAWN'])('%s is final', (status) => {
      for (const role of Object.values(Role)) {
        expect(allowedTransitions(APPLICATION_TRANSITIONS, status, role)).toEqual([]);
      }
    });

    it('cannot skip straight from SUBMITTED to SELECTED', () => {
      expect(canTransition(APPLICATION_TRANSITIONS, 'SUBMITTED', 'SELECTED', Role.COMPANY)).toBe(
        false,
      );
    });
  });

  describe('opportunities', () => {
    it('lets a company publish a draft directly and close it', () => {
      expect(canTransition(OPPORTUNITY_TRANSITIONS, 'DRAFT', 'PUBLISHED', Role.COMPANY)).toBe(true);
      expect(canTransition(OPPORTUNITY_TRANSITIONS, 'PUBLISHED', 'CLOSED', Role.COMPANY)).toBe(
        true,
      );
    });

    it('reserves approval of pending listings for admins', () => {
      expect(canTransition(OPPORTUNITY_TRANSITIONS, 'PENDING', 'PUBLISHED', Role.COMPANY)).toBe(
        false,
      );
      expect(canTransition(OPPORTUNITY_TRANSITIONS, 'PENDING', 'PUBLISHED', Role.ADMIN)).toBe(true);
    });

    it('never reopens a closed listing', () => {
      const all = Object.values(OpportunityStatus);
      for (const to of all) {
        for (const role of Object.values(Role)) {
          expect(canTransition(OPPORTUNITY_TRANSITIONS, 'CLOSED', to, role)).toBe(false);
        }
      }
    });
  });

  describe('assertTransition', () => {
    it('throws INVALID_STATUS_TRANSITION (422) listing the allowed targets', () => {
      let error: unknown;
      try {
        assertTransition(
          APPLICATION_TRANSITIONS,
          'SUBMITTED',
          'SELECTED',
          Role.COMPANY,
          'Application',
        );
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code: 'INVALID_STATUS_TRANSITION', status: 422 });
      expect((error as AppError).details?.[0].message).toContain('UNDER_REVIEW');
    });

    it('passes silently when allowed', () => {
      expect(() =>
        assertTransition(
          OPPORTUNITY_TRANSITIONS,
          'DRAFT',
          'PUBLISHED',
          Role.COMPANY,
          'Opportunity',
        ),
      ).not.toThrow();
    });
  });

  it('every target status in every map is itself a known status (no typos)', () => {
    const check = <S extends string>(map: TransitionMap<S>) => {
      const known = new Set(Object.keys(map));
      for (const targets of Object.values<object>(map)) {
        for (const to of Object.keys(targets)) expect(known.has(to)).toBe(true);
      }
    };
    check(APPLICATION_TRANSITIONS);
    check(OPPORTUNITY_TRANSITIONS);
  });
});

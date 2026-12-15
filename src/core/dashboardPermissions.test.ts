import { expect, it } from 'vitest';
import { dashboardPermissions } from './dashboardPermissions';

it('enables only recognized dashboard cards and normalizes IDs', () => {
  const grants = dashboardPermissions([' DASHBOARD-TOTAL-COMMISSION ', 'unrelated-card', null]);
  expect(grants['dashboard-total-commission']).toBe(true);
  expect(grants['dashboard-daybook']).toBe(false);
  expect(Object.values(dashboardPermissions([])).every((granted) => !granted)).toBe(true);
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { request } from '../../core/api';
import UserDashboardPage from './UserDashboardPage';

vi.mock('../../core/api', () => ({ request: vi.fn() }));
vi.mock('../../core/auth', () => ({ useAuth: () => ({ session: { username: 'partner' } }) }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it.each([true, false])(
  'uses the logged-in role to show active cards (role in profile: %s)',
  async (hasProfileRole) => {
    vi.mocked(request).mockImplementation(async (path) => {
      if (path.startsWith('/User/GetUserMasterDetailsforConfig?')) {
        return { Result: { UserMasterID: 42, ...(hasProfileRole ? { RoleID: 9 } : {}) } };
      }
      if (path === '/UserMgr/GetUserRolesByUserMasterID') return { Result: [{ RoleID: 9 }] };
      if (path === '/Config/RoleDashboardCardMasterGetList') {
        return {
          Result: {
            Items: [
              { RoleId: 9, DashboardCardId: 'dashboard-total-commission', Status: 1 },
              { RoleId: 9, DashboardCardId: 'dashboard-total-transactions', Status: 0 },
              { RoleId: 4, DashboardCardId: 'dashboard-transaction-amount', Status: 1 },
            ],
          },
        };
      }
      return {
        Result: {
          Summary: { TotalTransactions: 2, TransactionAmount: 100, TotalCommissionEarned: 5 },
          TransactionTrend: [],
          TopTransactions: [],
          Daybook: [],
        },
      };
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <UserDashboardPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Total commission earned')).toBeDefined();
    expect(screen.queryByText('Total transactions')).toBeNull();
    expect(screen.queryByText('Transaction amount')).toBeNull();
    expect(request).toHaveBeenCalledWith(
      '/Config/RoleDashboardCardMasterGetList',
      expect.objectContaining({
        method: 'POST',
        body: { RoleDashboardcardId: null, RoleId: 9, DashboardCardId: null, Status: 1 },
      }),
    );
    expect(
      vi
        .mocked(request)
        .mock.calls.filter(([path]) => path === '/UserMgr/GetUserRolesByUserMasterID'),
    ).toHaveLength(hasProfileRole ? 0 : 1);
  },
);

import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { UserMgrService } from '../services/UserMgrservice';
import PartnerWalletSummary from './PartnerWalletSummary';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each([7, '8', 9, 6, 10, undefined])('checks wallet visibility for role %s', (RoleID) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['profile', 'test', false], { Result: { RoleID, UserMasterId: 1 } });
  const fetchWallet = vi.spyOn(UserMgrService, 'getUserWallets').mockImplementation(
    () => new Promise(() => {}),
  );
  render(
    <QueryClientProvider client={client}>
      <PartnerWalletSummary username="test" />
    </QueryClientProvider>,
  );
  const allowed = RoleID === 7 || RoleID === '8' || RoleID === 9;
  expect(Boolean(screen.queryByLabelText('Wallet summary'))).toBe(allowed);
  expect(fetchWallet).toHaveBeenCalledTimes(allowed ? 1 : 0);
});

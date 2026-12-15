import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ProfileTabs from './ProfileTabs';
import { request } from '../../core/api';

vi.mock('../../core/api', () => ({ request: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function mount(userType: number) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfileTabs userType={userType} userId={17}>
        Account
      </ProfileTabs>
    </QueryClientProvider>,
  );
}

it.each([0, 1, 2, 3, 4, 5])('shows permitted sections for type %i', (type) => {
  mount(type);
  const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent?.slice(1));
  expect(tabs).toEqual([
    'User',
    'Address',
    'KYC',
    ...(type >= 3 ? ['Bank account', 'Configuration'] : []),
    ...(type >= 4 ? ['Parent Mapping'] : []),
    'Other Detail',
    ...(type >= 3 ? ['Wallet Detail'] : []),
  ]);
  expect(request).not.toHaveBeenCalled();
});

it('loads only the current account and masks document numbers', async () => {
  vi.mocked(request).mockResolvedValue({
    Result: [
      { UserMasterId: 17, DocumentNo: '1234567890' },
      { UserMasterId: 19, KycName: 'Unrelated' },
    ],
  });
  mount(0);
  fireEvent.click(screen.getByRole('tab', { name: /KYC/ }));
  await screen.findByText(/7890/);
  expect(request).toHaveBeenCalledWith(
    '/UserMgr/GetUserKycByUserMasterID?userMasterId=17',
    expect.anything(),
  );
  expect(screen.queryByText(/123456|Unrelated/)).toBeNull();
});

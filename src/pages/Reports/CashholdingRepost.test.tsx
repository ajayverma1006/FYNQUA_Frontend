import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { request } from '../../core/api';
import CashholdingRepost from './CashholdingRepost';
import { today } from '../Wallet/payinRequests';

vi.mock('../../core/api', () => ({ request: vi.fn() }));

it('defaults to today, searches the selected date and omits IDs and organisation names', async () => {
  vi.mocked(request).mockResolvedValue({
    Result: {
      Records: [
        {
          BalanceId: 42,
          'Balance Id': 43,
          Balance_Id: 44,
          UserMasterId: 57,
          OrganisationName: 'Example',
          UserName: 'Alex',
          BalancedDate: '2024-12-31T00:00:00',
          AvailableLimit: 1250,
        },
      ],
    },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CashholdingRepost />
    </QueryClientProvider>,
  );
  expect(request).not.toHaveBeenCalled();
  const input = screen.getByLabelText<HTMLInputElement>('Balance date');
  expect(input.readOnly).toBe(false);
  expect(input.value).toBe(today());
  fireEvent.change(input, { target: { value: '2025-01-01' } });
  fireEvent.click(screen.getByText('Search'));
  expect(await screen.findByText('1250')).toBeTruthy();
  expect(screen.getByText('Available limits for 2024-12-31')).toBeTruthy();
  expect(screen.getByText('Alex')).toBeTruthy();
  expect(screen.getByRole('cell', { name: '2024-12-31' })).toBeTruthy();
  expect(screen.queryByText(/^(42|43|44)$/)).toBeNull();
  expect(screen.queryByText(/Balance Id|User Master Id|Organisation Name/)).toBeNull();
  expect(request).toHaveBeenCalledWith('/Report/GetDateWiseAvailableLimit', {
    method: 'POST',
    body: { BalancedDate: '2025-01-01T00:00:00' },
    signal: expect.any(AbortSignal),
  });
});

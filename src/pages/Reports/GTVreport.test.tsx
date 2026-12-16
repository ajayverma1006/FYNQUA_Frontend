import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReportService } from '../../services/ReportService';
import GTVreport from './GTVreport';

vi.mock('../../services/ReportService', () => ({
  ReportService: { getServiceWiseGTVReport: vi.fn() },
}));

it('searches by service and displays the returned report columns', async () => {
  vi.mocked(ReportService.getServiceWiseGTVReport).mockResolvedValue({
    Result: { Records: [{ ServiceName: 'Recharge', GTV: 1234 }] },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GTVreport />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Service ID'), { target: { value: '7' } });
  fireEvent.click(screen.getByText('Search'));
  expect((await screen.findAllByText('Recharge')).length).toBe(2);
  expect(screen.getByText('₹1,234.00', { selector: 'strong' })).toBeTruthy();
  expect(ReportService.getServiceWiseGTVReport).toHaveBeenCalledWith(
    expect.objectContaining({ ServiceId: 7, UserMasterId: null, TxnPlatform: null }),
    expect.any(AbortSignal),
  );
});

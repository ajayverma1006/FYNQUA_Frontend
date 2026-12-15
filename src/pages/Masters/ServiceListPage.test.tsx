import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { request } from '../../core/api';
import ServiceListPage from './ServiceListPage';

vi.mock('../../core/api', () => ({ request: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it.each(['Create', 'Edit'])('submits the %s service form as multipart data', async (mode) => {
  const fields = {
    ServiceTypeId: 2,
    ServiceCode: 'DEMO',
    ServiceName: 'Demo service',
    ServiceAccountNo: '001234',
    ServcieIfsccode: 'TEST0000123',
    ServiceAccName: 'Demo account',
    ServiceMobileNo: '0123456789',
    RoutePath: '/Dashboard/DummyServiceTransactions',
  };
  vi.mocked(request).mockImplementation(async (path) => ({
    Result: path === '/MasterData/GetAllServiceTypes'
      ? [{ ServiceTypeId: 2, ServiceTypeName: 'Demo type' }]
      : path.startsWith('/MasterData/GetServiceByID')
        ? { ...fields, ServiceId: 7 }
        : [],
  }));
  const editing = mode === 'Edit';
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/Dashboard/servicemst/${mode}${editing ? '?id=7' : ''}`]}>
        <ServiceListPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('option', { name: 'Demo type' });
  const icon = new File(['image'], 'icon.png', { type: 'image/png' });
  if (editing) {
    expect(screen.getByDisplayValue(fields.RoutePath)).toBeDefined();
  } else {
    fireEvent.change(screen.getByLabelText('Service type name'), { target: { value: '2' } });
    for (const [label, value] of [
      ['Service code', fields.ServiceCode],
      ['Service name', fields.ServiceName],
      ['Service account number', fields.ServiceAccountNo],
      ['Service IFSC code', fields.ServcieIfsccode],
      ['Service account name', fields.ServiceAccName],
      ['Service mobile number', fields.ServiceMobileNo],
      ['Route path', fields.RoutePath],
    ]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.change(screen.getByLabelText('Service icon'), { target: { files: [icon] } });
  }
  fireEvent.submit(screen.getByLabelText('Route path').closest('form')!);
  const endpoint = editing ? '/MasterData/UpdateService' : '/MasterData/CreateService';
  await waitFor(() => expect(request).toHaveBeenCalledWith(endpoint, expect.objectContaining({
    method: 'POST',
    body: expect.any(FormData),
  })));
  const body = vi.mocked(request).mock.calls.find(([path]) => path === endpoint)?.[1]?.body as FormData;
  for (const [key, value] of Object.entries(fields)) expect(body.get(key)).toBe(String(value));
  expect(body.get('ServiceId')).toBe(editing ? '7' : null);
  expect(body.get('File')).toEqual(editing ? null : icon);
});

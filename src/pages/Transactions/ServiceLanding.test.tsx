import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { request } from '../../core/api';
import ServiceLanding from './ServiceLanding';

vi.mock('../../core/api', () => ({ request: vi.fn() }));
vi.mock('../../core/auth', () => ({ useAuth: () => ({ session: { username: 'partner' } }) }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it.each([true, false])('loads service cards with profile role available: %s', async (hasProfileRole) => {
  vi.mocked(request).mockImplementation(async (path) => {
    if (path.startsWith('/User/GetUserMasterDetailsforConfig?')) {
      return { Result: { UserMasterID: 42, ...(hasProfileRole ? { RoleID: 9 } : {}) } };
    }
    if (path === '/UserMgr/GetUserRolesByUserMasterID') return { Result: [{ RoleID: 9 }] };
    return {
      Result: [{
        ServiceId: 1,
        ServiceName: 'Demo service',
        ServiceIcon: '/uploads/Services/demo.png',
        RoutePath: 'DummyServiceTransactions',
      }, {
        ServiceId: 2,
        ServiceName: 'Null route service',
        RoutePath: null,
      }, {
        ServiceId: 3,
        ServiceName: 'Empty route service',
        RoutePath: '',
      }, {
        ServiceId: 4,
        ServiceName: 'Blank route service',
        RoutePath: '   ',
      }],
    };
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ServiceLanding />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  const service = await screen.findByRole('link', { name: 'Demo service' });
  expect(service.getAttribute('href')).toBe('/Dashboard/DummyServiceTransactions');
  for (const name of ['Null route service', 'Empty route service', 'Blank route service']) {
    expect(screen.getByRole('heading', { name })).toBeDefined();
    expect(screen.queryByRole('link', { name })).toBeNull();
  }
  const icon = screen.getByRole('img', { name: 'Service icon' });
  expect(icon.getAttribute('src')).toContain('/uploads/Services/demo.png');
  expect(icon.getAttribute('width')).toBe('150');
  expect(icon.getAttribute('height')).toBe('150');
  expect(request).toHaveBeenCalledWith('/Config/ServiceRoleMasterGetList', expect.objectContaining({
    method: 'POST',
    body: { ServiceRoleId: null, ServiceId: null, RoleId: 9, UserId: null, Status: null },
  }));
  const roleRequests = vi.mocked(request).mock.calls.filter(([path]) => path === '/UserMgr/GetUserRolesByUserMasterID');
  expect(roleRequests).toHaveLength(hasProfileRole ? 0 : 1);
});

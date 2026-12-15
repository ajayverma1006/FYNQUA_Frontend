import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { request } from '../../core/api';
import MyProfilePage from './MyProfilePage';

vi.mock('../../core/auth', () => ({
  useAuth: () => ({ session: { username: 'alex+1', displayName: 'Alex' } }),
}));
vi.mock('../../core/api', () => ({ request: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('loads the signed-in account and displays only profile fields', async () => {
  vi.mocked(request).mockResolvedValue({
    Result: { EmailId: 'alex@example.com', UserTypeId: 5, SecretKey: 'private-value' },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MyProfilePage />
    </QueryClientProvider>,
  );
  await screen.findByText('alex@example.com');
  expect(request).toHaveBeenCalledWith(
    '/User/GetUserMasterDetailsforConfig?UserName=alex%2B1',
    expect.objectContaining({ signal: expect.anything() }),
  );
  screen.getByText('Alex');
  expect(screen.queryByText('private-value')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
  expect(screen.queryByText('alex@example.com')).toBeNull();
  expect(screen.queryByTitle('Copy email address')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Show' }));
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  fireEvent.click(screen.getByTitle('Copy email address'));
  expect(writeText).toHaveBeenCalledWith('alex@example.com');
  await screen.findByText('Email address copied');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByText('Profile refreshed');
});

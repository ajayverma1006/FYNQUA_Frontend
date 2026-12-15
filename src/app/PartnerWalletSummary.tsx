import { Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, Loading } from '../components/Status';
import { request } from '../core/api';
import { fieldValue, recordId, rows, type Row } from '../pages/Usermanager/userWizardData';
import { UserMgrService } from '../services/UserMgrservice';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

function amount(value: unknown) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim())) &&
    Number.isFinite(Number(value))
    ? currency.format(Number(value))
    : '—';
}

export default function PartnerWalletSummary({ username }: { username: string }) {
  const profile = useQuery({
    queryKey: ['profile', username, false],
    queryFn: ({ signal }) =>
      request<Row>(
        '/User/GetUserMasterDetailsforConfig?UserName=' + encodeURIComponent(username),
        { signal },
      ),
    retry: false,
  });
  const userId = recordId(profile.data?.Result, 'UserMasterId') ||
    recordId(profile.data?.Result, 'UserId');
  const roleId = Number(fieldValue(profile.data?.Result ?? {}, 'RoleId'));
  const canViewWallet = [7, 8, 9].includes(roleId);
  const wallets = useQuery({
    queryKey: ['user-wallets', userId],
    enabled: canViewWallet && userId > 0,
    queryFn: async ({ signal }) =>
      rows((await UserMgrService.getUserWallets({ UserMasterId: userId, Status: 0 }, signal)).Result),
    retry: false,
  });

  if (!canViewWallet) return null;

  return (
    <Box component="section" className="card" aria-label="Wallet summary" sx={{ mb: 3 }}>
      {!userId ? <p>Wallet details are unavailable for this profile.</p> : wallets.isPending ? (
        <Loading />
      ) : wallets.isError ? (
        <ErrorState error={wallets.error} retry={() => void wallets.refetch()} />
      ) : wallets.data.length ? (
        wallets.data.map((wallet, index) => (
          <Box
            component="dl"
            key={String(fieldValue(wallet, 'UserDetailId') ?? index)}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 2,
              m: 0,
              '& + dl': { mt: 2, pt: 2, borderTop: '1px solid var(--color-border)' },
              '& dt': { color: 'var(--color-text-secondary)' },
              '& dd': { m: 0, fontWeight: 'bold', fontSize: '1.25rem' },
            }}
          >
            <div>
              <dt>Wallet balance</dt>
              <dd>{amount(fieldValue(wallet, 'AvailableLimit'))}</dd>
            </div>
            <div>
              <dt>Threshold limit</dt>
              <dd>{amount(fieldValue(wallet, 'ThresoldLimit'))}</dd>
            </div>
          </Box>
        ))
      ) : <p>No wallet details found.</p>}
    </Box>
  );
}

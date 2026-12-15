import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ProfileTabs from './ProfileTabs';
import { recordId } from './userWizardData';
import ContentCopy from '@mui/icons-material/ContentCopy';
import Refresh from '@mui/icons-material/Refresh';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import AlternateEmail from '@mui/icons-material/AlternateEmail';
import Apartment from '@mui/icons-material/Apartment';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import Snackbar from '@mui/material/Snackbar';
import { useAuth } from '../../core/auth';
import { request } from '../../core/api';
import { ErrorState, Loading } from '../../components/Status';
import './MyProfilePage.css';

export default function MyProfilePage() {
  const { session } = useAuth();
  const cache = useQueryClient();
  const [hidden, setHidden] = useState(false);
  const [notice, setNotice] = useState('');
  const username = session?.username ?? '';
  const profile = useQuery({
    queryKey: ['profile', username, false],
    enabled: !!username,
    queryFn: ({ signal }) =>
      request('/User/GetUserMasterDetailsforConfig?UserName=' + encodeURIComponent(username), {
        signal,
      }),
  });
  if (!session) return null;
  const result = profile.data?.Result;
  const row = Array.isArray(result) ? result[0] : result;
  const userId = recordId(row, 'UserMasterId') || recordId(row, 'UserId');
  const fields = new Map<string, string>();
  if (row && typeof row === 'object') {
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'string' || typeof value === 'number')
        fields.set(key.toLowerCase(), String(value).trim());
    }
  }
  const name = session.displayName.trim() || username;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const status = fields.get('statusname');
  const type = fields.get('usertypename');
  const role = fields.get('rolename');
  const email = fields.get('emailid') || fields.get('email');
  const phone = fields.get('mobileno') || fields.get('mobilenumber');

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label + ' copied');
    } catch {
      setNotice('Copy unavailable. Select the text to copy it manually.');
    }
  }

  function detail(Icon: typeof Apartment, label: string, value?: string, privateField = false) {
    const masked = privateField && hidden;
    return (
      <div className="mp-row">
        <dt>
          <Icon aria-hidden="true" fontSize="small" />
          {label}
        </dt>
        <dd>
          {value ? (masked ? '••••••••' : value) : 'Not provided'}
          {value && !masked && (
            <button
              type="button"
              title={'Copy ' + label.toLowerCase()}
              onClick={() => void copy(label, value)}
            >
              <ContentCopy fontSize="small" />
            </button>
          )}
        </dd>
      </div>
    );
  }

  return (
    <div className="my-profile">
      <div className="mp-heading">
        <h1>My profile</h1>
        <button
          className="secondary"
          disabled={profile.isFetching}
          onClick={async () => {
            const refreshed = await profile.refetch();
            if (refreshed.isSuccess) {
              await cache.invalidateQueries({ queryKey: ['my-profile-detail', userId] });
              setNotice('Profile refreshed');
            }
          }}
        >
          <Refresh fontSize="small" />
          {profile.isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      <section className="mp-cover">
        <svg viewBox="0 0 500 200" preserveAspectRatio="none" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${240 + i * 5} C220 ${210 - i * 9} 235 ${-130 + i * 12} 520 ${40 + i * 6}`}
            />
          ))}
        </svg>
        <span className="mp-avatar" aria-hidden="true">
          {initials}
        </span>
        <div>
          <h2>{name}</h2>
          <div className="mp-meta">
            {type || username}
            {status && <span data-active={/^(active|activated)$/i.test(status)}>{status}</span>}
          </div>
        </div>
      </section>
      {profile.isPending ? (
        <Loading />
      ) : profile.isError ? (
        <ErrorState error={profile.error} retry={() => void profile.refetch()} />
      ) : (
        <ProfileTabs key={username} userId={userId} userType={session.userTypeId}>
          <div className="mp-panels">
            <section className="card">
              <div className="mp-heading">
                <h2>Account details</h2>
              </div>
              <dl>
                {detail(AlternateEmail, 'Username', fields.get('username') || username)}
                {['First name', 'Middle name', 'Last name', 'Gender'].map((label) => {
                  const value =
                    fields.get(label.toLowerCase().replace(' ', '')) ||
                    (label === 'Gender' ? fields.get('gendername') : undefined);
                  return value && <div key={label}>{detail(BadgeOutlined, label, value)}</div>;
                })}
                {detail(
                  Apartment,
                  'Organisation',
                  fields.get('organisationname') || fields.get('organizationname'),
                )}
                {role && role !== type && detail(BadgeOutlined, 'Role', role)}
                {fields.get('usercode') &&
                  detail(BadgeOutlined, 'User code', fields.get('usercode'))}
              </dl>
            </section>
            <section className="card">
              <div className="mp-heading">
                <h2>Contact details</h2>
                <button className="secondary" onClick={() => setHidden(!hidden)}>
                  {hidden ? (
                    <VisibilityOutlined fontSize="small" />
                  ) : (
                    <VisibilityOffOutlined fontSize="small" />
                  )}
                  {hidden ? 'Show' : 'Hide'}
                </button>
              </div>
              <dl>
                {detail(EmailOutlined, 'Email address', email, true)}
                {detail(PhoneOutlined, 'Mobile number', phone, true)}
              </dl>
            </section>
          </div>
        </ProfileTabs>
      )}
      <Snackbar
        open={!!notice}
        message={notice}
        autoHideDuration={2400}
        onClose={() => setNotice('')}
      />
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import ServiceIcon from '../../components/ServiceIcon';
import { ErrorState, Loading } from '../../components/Status';
import { request } from '../../core/api';
import { useAuth } from '../../core/auth';
import { ConfigService } from '../../services/ConfigService';
import { UserMgrService } from '../../services/UserMgrservice';
import { fieldValue, recordId, rows, type Row } from '../Usermanager/userWizardData';
import './ServiceLanding.css';

function serviceRoute(value: unknown) {
  const path = typeof value === 'string' ? value.trim() : '';
  if (!path || /^[#?]/.test(path) || path.startsWith('//') || /[:\\]/.test(path)) return '';
  if (path.startsWith('/')) return path;
  return /^dashboard\//i.test(path) ? `/${path}` : `/Dashboard/${path}`;
}

async function loadServices(username: string, signal: AbortSignal) {
  const profile = await request<Row>(
    '/User/GetUserMasterDetailsforConfig?UserName=' + encodeURIComponent(username),
    { signal },
  );
  const roleId = recordId(profile.Result, 'RoleId');
  let roleIds = roleId ? [roleId] : [];
  if (!roleId) {
    const userId = recordId(profile.Result, 'UserMasterId') || recordId(profile.Result, 'UserId');
    if (!userId) throw new Error('Your profile does not contain a valid user ID.');
    const assignedRoles = await UserMgrService.getUserRolesByUserMasterId(userId, signal);
    roleIds = [...new Set(rows(assignedRoles.Result).map((role) => recordId(role, 'RoleId')).filter(Boolean))];
  }

  const results = await Promise.all(roleIds.map((id) =>
    ConfigService.serviceRoleMasterGetList(
      { ServiceRoleId: null, ServiceId: null, RoleId: id, UserId: null, Status: null },
      signal,
    ),
  ));
  const services = new Map<string, { name: string; icon: unknown; route: string }>();
  for (const row of results.flatMap((result) => rows(result.Result))) {
    const name = String(fieldValue(row, 'ServiceName') ?? '').trim();
    if (!name) continue;
    const route = serviceRoute(fieldValue(row, 'RoutePath'));
    const key = String(recordId(row, 'ServiceId') || `${name}:${route}`);
    if (!services.has(key)) services.set(key, { name, icon: fieldValue(row, 'ServiceIcon'), route });
  }
  return Array.from(services, ([id, service]) => ({ id, ...service }));
}

export default function ServiceLanding() {
  const { session } = useAuth();
  const services = useQuery({
    queryKey: ['service-landing', session?.username],
    queryFn: ({ signal }) => loadServices(session!.username, signal),
    enabled: !!session,
    retry: false,
  });

  if (!session) return <ErrorState error={new Error('Sign in to view your services.')} />;
  return (
    <section aria-labelledby="service-landing-title">
      <h1 id="service-landing-title">Services</h1>
      {services.isPending ? <Loading /> : services.isError ? (
        <ErrorState error={services.error} retry={() => void services.refetch()} />
      ) : services.data.length ? (
        <ul className="service-landing-grid">
          {services.data.map(({ id, name, icon, route }) => (
            <li className="card service-landing-card" key={id}>
              <ServiceIcon value={icon} size={150} />
              <h2>{route ? <Link to={route}>{name}</Link> : name}</h2>
            </li>
          ))}
        </ul>
      ) : <p>No services are available for your role.</p>}
    </section>
  );
}

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../core/auth';
import { request } from '../../core/api';
import { UserDashboard } from '../../components/UserDashboard';
import { dashboardPermissions } from '../../core/dashboardPermissions';
import { ErrorState, Loading } from '../../components/Status';
import { ConfigService } from '../../services/ConfigService';
import { UserMgrService } from '../../services/UserMgrservice';
import { fieldValue, recordId, rows, type Row } from '../Usermanager/userWizardData';

async function loadCardPermissions(userId: number, profileRoleId: number, signal: AbortSignal) {
  let roleIds = [profileRoleId];
  if (!profileRoleId) {
    const assignedRoles = await UserMgrService.getUserRolesByUserMasterId(userId, signal);
    roleIds = [
      ...new Set(
        rows(assignedRoles.Result)
          .map((role) => recordId(role, 'RoleId'))
          .filter(Boolean),
      ),
    ];
  }

  const cardsByRole = await Promise.all(
    roleIds.map(async (roleId) => {
      const response = await ConfigService.roleDashboardCardMasterGetList(
        { RoleDashboardcardId: null, RoleId: roleId, DashboardCardId: null, Status: 1 },
        signal,
      );
      return rows(response.Result).filter((card) => {
        const returnedRoleId = fieldValue(card, 'RoleId');
        const status = fieldValue(card, 'Status');
        return (
          (returnedRoleId == null || Number(returnedRoleId) === roleId) &&
          (status == null || status === 1 || status === '1' || status === true)
        );
      });
    }),
  );
  return dashboardPermissions(
    cardsByRole.flat().map((card) => fieldValue(card, 'DashboardCardId')),
  );
}

export default function UserDashboardPage() {
  const { session } = useAuth();
  const profile = useQuery({
    queryKey: ['profile', session?.username, false],
    queryFn: ({ signal }) =>
      request<Row>(
        '/User/GetUserMasterDetailsforConfig?UserName=' + encodeURIComponent(session!.username),
        { signal },
      ),
    enabled: !!session,
  });
  const details = profile.data?.Result;
  const userId = recordId(details, 'UserId') || recordId(details, 'UserMasterId');
  const roleId = recordId(details, 'RoleId');

  const permissions = useQuery({
    queryKey: ['dashboard-card-permissions', session?.username, userId, roleId],
    queryFn: ({ signal }) => loadCardPermissions(userId, roleId, signal),
    enabled: !!session && profile.isSuccess && !!userId,
    retry: false,
    refetchInterval: 60000,
  });

  if (profile.isPending) return <Loading />;
  if (profile.isError) return <ErrorState error={profile.error} retry={() => profile.refetch()} />;
  if (!userId)
    return <ErrorState error={new Error('Your profile does not contain a valid user ID.')} />;
  if (permissions.isPending) return <Loading />;
  if (permissions.isError)
    return <ErrorState error={permissions.error} retry={() => void permissions.refetch()} />;

  return <UserDashboard userId={userId} cardPermissions={permissions.data} />;
}

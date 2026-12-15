import CreatePanelDialog from './CreatePanelDialog';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { AppMgrService, type UpdateUserRoleRequest } from '../../services/AppMgrService';
import { ErrorState, Loading } from '../../components/Status';
import '../Masters/MasterDataCrudPage.css';

type Row = Record<string, unknown>;
type Mode = 'create' | 'edit' | 'view' | null;
type SortState = { column: string; direction: 'asc' | 'desc' } | null;
type UserRoleForm = UpdateUserRoleRequest;

const hiddenRoleNames = new Set(['api admin', 'partner api', 'partner admin']);
const hiddenDetailFields = new Set([
  'status',
  'applicationid',
  'usermasterid',
  'displayname',
  'roleid',
  'roledescription',
  'createdby',
  'updatedby',
]);
const columns = ['UserRoleID', 'RoleName', 'ApplicationName', 'StatusName'];
const PAGE_SIZE = 20;
const emptyForm: UserRoleForm = {
  UserRoleID: 0,
  RoleID: 0,
  ApplicationID: 0,
  UserMasterID: 0,
  Status: 1,
};

function formatDetail(key: string, item: unknown) {
  if (/^(CreatedOn|UpdatedOn)$/i.test(key)) {
    return String(item ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '—';
  }
  return String(item ?? '—');
}

function records(value: unknown): Row[] {
  if (Array.isArray(value))
    return value.filter((item): item is Row => Boolean(item) && typeof item === 'object');
  if (value && typeof value === 'object') {
    const nested = Object.values(value).find(Array.isArray);
    return nested ? records(nested) : [value as Row];
  }
  return [];
}
function value(row: Row, key: string) {
  const matchingKey = Object.keys(row).find((item) => item.toLowerCase() === key.toLowerCase());
  return matchingKey ? row[matchingKey] : undefined;
}
function numberValue(item: unknown) {
  const result = Number(item);
  return Number.isFinite(result) ? result : 0;
}
function rowId(row: Row) {
  return numberValue(value(row, 'UserRoleID'));
}
function toForm(row: Row): UserRoleForm {
  return {
    UserRoleID: rowId(row),
    RoleID: numberValue(value(row, 'RoleID')),
    ApplicationID: numberValue(value(row, 'ApplicationID')),
    UserMasterID: numberValue(value(row, 'UserMasterID')),
    Status: numberValue(value(row, 'Status')),
  };
}

export default function UserRoleComponent() {
  const cache = useQueryClient();
  const [activeOnly, setActiveOnly] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<UserRoleForm | null>(null);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<unknown>();
  const [saving, setSaving] = useState(false);
  const list = useQuery({
    queryKey: ['user-role', activeOnly],
    queryFn: async ({ signal }) =>
      records((await AppMgrService.getAllUserRoles(activeOnly ? 1 : undefined, signal)).Result),
    retry: false,
  });
  const roles = useQuery({
    queryKey: ['role-master', false],
    queryFn: async ({ signal }) => records((await AppMgrService.getAllRoles(signal)).Result),
    retry: false,
  });
  const selectableRoles = roles.data?.filter(
    (row) => !hiddenRoleNames.has(String(value(row, 'RoleName')).trim().toLowerCase()),
  );
  const applications = useQuery({
    queryKey: ['user-role-applications'],
    queryFn: async ({ signal }) => records((await AppMgrService.getAllApplications(signal)).Result),
    retry: false,
  });
  const gridRows = useMemo(() => {
    const roleNames = new Map(
      (roles.data ?? []).map((row) => [numberValue(value(row, 'RoleID')), value(row, 'RoleName')]),
    );
    const applicationNames = new Map(
      (applications.data ?? []).map((row) => [
        numberValue(value(row, 'ApplicationID')),
        value(row, 'ApplicationName'),
      ]),
    );
    return (list.data ?? []).map((row) => ({
      ...row,
      StatusName:
        value(row, 'StatusName') ??
        (String(value(row, 'Status')) === '1'
          ? 'Active'
          : String(value(row, 'Status')) === '0'
            ? 'Inactive'
            : undefined),
      RoleName: value(row, 'RoleName') ?? roleNames.get(numberValue(value(row, 'RoleID'))),
      ApplicationName:
        value(row, 'ApplicationName') ??
        applicationNames.get(numberValue(value(row, 'ApplicationID'))),
    }));
  }, [list.data, roles.data, applications.data]);
  const detail = useQuery({
    queryKey: ['user-role', 'detail', selectedId],
    enabled: selectedId !== null && mode !== 'create',
    queryFn: async ({ signal }) =>
      records((await AppMgrService.getUserRoleById(selectedId!, signal)).Result)[0],
    retry: false,
  });
  const form = draft ?? (mode === 'edit' && detail.data ? toForm(detail.data) : emptyForm);
  const remove = useMutation({
    mutationFn: (id: number) => AppMgrService.deleteUserRole(id),
    onSuccess: async () => {
      setMode(null);
      setSelectedId(null);
      setMessage('User role deleted.');
      await cache.invalidateQueries({ queryKey: ['user-role'] });
    },
    onError: setError,
  });

  useEffect(() => setPage(1), [activeOnly, list.data]);
  const visibleRows = useMemo(() => {
    const filtered = gridRows.filter((row) =>
      columns.every((column) => {
        const filter = filters[column]?.trim().toLocaleLowerCase();
        return (
          !filter ||
          String(value(row, column) ?? '')
            .toLocaleLowerCase()
            .includes(filter)
        );
      }),
    );
    const sorted = [...filtered];
    if (sort) {
      sorted.sort((left, right) => {
        const leftValue = value(left, sort.column);
        const rightValue = value(right, sort.column);
        const comparison =
          typeof leftValue === 'number' && typeof rightValue === 'number'
            ? leftValue - rightValue
            : String(leftValue ?? '').localeCompare(String(rightValue ?? ''), undefined, {
                numeric: true,
                sensitivity: 'base',
              });
        return sort.direction === 'asc' ? comparison : -comparison;
      });
    }
    return sorted;
  }, [filters, gridRows, sort]);
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = visibleRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function open(nextMode: Exclude<Mode, null>, row?: Row) {
    setError(undefined);
    setMessage('');
    setMode(nextMode);
    const id = row ? rowId(row) : null;
    setSelectedId(id || null);
    setDraft(null);
  }
  function updateField<K extends keyof UserRoleForm>(field: K, fieldValue: UserRoleForm[K]) {
    setDraft((current) => ({ ...(current ?? form), [field]: fieldValue }));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setSaving(true);
    try {
      if (mode === 'create') {
        const { RoleID, ApplicationID, UserMasterID, Status } = form;
        await AppMgrService.createUserRole({ RoleID, ApplicationID, UserMasterID, Status });
      } else await AppMgrService.updateUserRole({ ...form, UserRoleID: selectedId! });
      setMessage(mode === 'create' ? 'User role created.' : 'User role updated.');
      setMode(null);
      setSelectedId(null);
      await cache.invalidateQueries({ queryKey: ['user-role'] });
    } catch (caught) {
      setError(caught);
    } finally {
      setSaving(false);
    }
  }
  if (list.isPending) return <Loading />;
  if (list.isError) return <ErrorState error={list.error} retry={() => void list.refetch()} />;
  return (
    <section className="card master-data-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Access Manager</p>
          <h1>User Role</h1>
        </div>
        <button type="button" onClick={() => open('create')}>
          Create user role
        </button>
      </div>
      {!mode && error != null && <ErrorState error={error} />}
      {roles.isError && <ErrorState error={roles.error} retry={() => void roles.refetch()} />}
      {applications.isError && (
        <ErrorState error={applications.error} retry={() => void applications.refetch()} />
      )}
      {message && (
        <p className="notice success" role="status">
          {message}
        </p>
      )}
      <div className="master-toolbar">
        <label>
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(event) => setActiveOnly(event.target.checked)}
          />{' '}
          Active only
        </label>
        <button
          className="secondary"
          type="button"
          onClick={() => {
            void list.refetch();
            void roles.refetch();
            void applications.refetch();
          }}
        >
          Refresh
        </button>
      </div>
      {!list.data.length ? (
        <p>No user roles found.</p>
      ) : (
        <>
          <div className="master-table-wrap">
            <table aria-label="User roles">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column}
                      aria-sort={
                        sort?.column === column
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <button
                        type="button"
                        className="master-sort"
                        onClick={() => {
                          setPage(1);
                          setSort((current) =>
                            current?.column === column
                              ? { column, direction: current.direction === 'asc' ? 'desc' : 'asc' }
                              : { column, direction: 'asc' },
                          );
                        }}
                      >
                        {column}
                        <span aria-hidden="true">
                          {sort?.column === column
                            ? sort.direction === 'asc'
                              ? ' ↑'
                              : ' ↓'
                            : ' ↕'}
                        </span>
                      </button>
                    </th>
                  ))}
                  <th>Actions</th>
                </tr>
                <tr className="master-filter-row">
                  {columns.map((column) => (
                    <th key={column}>
                      <input
                        type="search"
                        placeholder="Filter"
                        value={filters[column] ?? ''}
                        aria-label={`Filter by ${column}`}
                        onChange={(event) => {
                          setPage(1);
                          setFilters((current) => ({ ...current, [column]: event.target.value }));
                        }}
                      />
                    </th>
                  ))}
                  <th>
                    <button
                      type="button"
                      className="secondary master-clear-filters"
                      disabled={!Object.values(filters).some(Boolean)}
                      onClick={() => {
                        setPage(1);
                        setFilters({});
                      }}
                    >
                      Clear
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {!pagedRows.length ? (
                  <tr>
                    <td colSpan={columns.length + 1}>No records match the selected filters.</td>
                  </tr>
                ) : (
                  pagedRows.map((row, index) => (
                    <tr key={rowId(row) || index}>
                      {columns.map((column) => (
                        <td key={column}>{String(value(row, column) ?? '—')}</td>
                      ))}
                      <td>
                        <div className="master-actions">
                          <button
                            type="button"
                            className="master-action view"
                            title="View user role"
                            aria-label="View user role"
                            onClick={() => open('view', row)}
                            data-grid-icon="true"
                          >
                            <VisibilityOutlinedIcon fontSize="small" />
                          </button>
                          <button
                            type="button"
                            className="master-action edit"
                            title="Edit user role"
                            aria-label="Edit user role"
                            onClick={() => open('edit', row)}
                            data-grid-icon="true"
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </button>
                          <button
                            type="button"
                            className="master-action delete"
                            disabled={remove.isPending}
                            title="Delete user role"
                            aria-label="Delete user role"
                            onClick={() => {
                              if (window.confirm('Delete this user role?'))
                                remove.mutate(rowId(row));
                            }}
                            data-grid-icon="true"
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!!visibleRows.length && (
            <nav className="toolbar pagination master-pagination" aria-label="User role pagination">
              <span>
                {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, visibleRows.length)} of {visibleRows.length}{' '}
                records · Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="secondary"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="secondary"
                disabled={currentPage === totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
      {mode && (
        <CreatePanelDialog
          edit={mode === 'edit'}
          create={mode === 'create'}
          view={mode === 'view'}
          title={
            mode === 'edit'
              ? 'Update user role'
              : mode === 'view'
                ? 'User role details'
                : 'Create user role'
          }
          onClose={() => setMode(null)}
        >
          <section className="card gateway-editor" aria-label={`${mode} user role`}>
            {error != null && <ErrorState error={error} />}
            <button type="button" className="secondary" onClick={() => setMode(null)}>
              Close
            </button>
            <h2>
              {mode === 'create'
                ? 'Create user role'
                : mode === 'edit'
                  ? 'Update user role'
                  : 'User role details'}
            </h2>
            {detail.isError && mode !== 'create' ? (
              <ErrorState error={detail.error} retry={() => void detail.refetch()} />
            ) : detail.isPending && mode !== 'create' ? (
              <Loading />
            ) : mode === 'view' ? (
              <dl className="master-details">
                {Object.entries(detail.data ?? form)
                  .filter(([key]) => !hiddenDetailFields.has(key.toLowerCase()))
                  .map(([key, item]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>{formatDetail(key, item)}</dd>
                    </div>
                  ))}
              </dl>
            ) : (
              <form className="master-form" onSubmit={submit}>
                <div className="master-form-grid">
                  {mode === 'edit' && (
                    <label className="master-field">
                      User role ID
                      <input type="number" readOnly value={form.UserRoleID} />
                    </label>
                  )}

                  <label className="master-field">
                    User master ID
                    <input
                      required
                      type="number"
                      min={1}
                      max={Number.MAX_SAFE_INTEGER}
                      value={form.UserMasterID || ''}
                      onChange={(event) => updateField('UserMasterID', Number(event.target.value))}
                    />
                  </label>
                  {(
                    [
                      ['RoleID', 'Role', 'RoleName', selectableRoles],
                      ['ApplicationID', 'Application', 'ApplicationName', applications.data],
                    ] as const
                  ).map(([field, label, name, options]) => (
                    <label className="master-field" key={field}>
                      {label}
                      <select
                        required
                        value={form[field] || ''}
                        onChange={(event) => updateField(field, Number(event.target.value))}
                      >
                        <option value="">Select {label.toLowerCase()}</option>
                        {options?.map((row) => {
                          const id = numberValue(value(row, field));
                          return (
                            <option key={id} value={id}>
                              {String(value(row, name) ?? label)} ({id})
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  ))}
                  <label className="master-field">
                    Status
                    <select
                      value={form.Status}
                      onChange={(event) => updateField('Status', Number(event.target.value))}
                    >
                      <option value={1}>Active</option>
                      <option value={0}>Inactive</option>
                    </select>
                  </label>
                </div>
                <button type="submit" disabled={saving}>
                  {mode === 'create' ? 'Create user role' : 'Update user role'}
                </button>
              </form>
            )}
          </section>
        </CreatePanelDialog>
      )}
    </section>
  );
}

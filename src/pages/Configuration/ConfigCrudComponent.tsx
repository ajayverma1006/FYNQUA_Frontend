import { useMemo, useState, type FormEvent } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import { DataTable, title, textValue } from '../../components/DataTable';
import { formatAuditDate } from '../../core/formatAuditDate';
import { ErrorState, Loading } from '../../components/Status';
import ServiceIcon from '../../components/ServiceIcon';
import { MasterDataService } from '../../services/MasterDataService';
import CreatePanelDialog from '../AppManager/CreatePanelDialog';
import ConfigFields, { readValues } from './ConfigFields';
import {
  configOperations,
  configResources,
  type Values,
  type OperationKey,
  type ConfigResource,
} from './configResources';
import '../Masters/MasterDataCrudPage.css';

type Row = Record<string, unknown>;
const serviceAgencyChargeLookups = [
  {
    source: 'AgencyID',
    name: 'AgencyName',
    lookupId: 'AgencyId',
    lookupName: 'AgencyName',
    load: (signal?: AbortSignal) => MasterDataService.getAllAgencies(signal),
  },
  {
    source: 'ServiceID',
    name: 'ServiceName',
    lookupId: 'ServiceId',
    lookupName: 'ServiceName',
    load: (signal?: AbortSignal) => MasterDataService.getAllServices(signal),
  },
  {
    source: 'SlabTypeId',
    name: 'SlabTypeName',
    lookupId: 'SlabTypId',
    lookupName: 'SlabTypeName',
    load: (signal?: AbortSignal) => MasterDataService.getAllSlabTypes(signal),
  },
  {
    source: 'CalculationTypeId',
    name: 'CalculationTypeName',
    lookupId: 'CalculationTypeId',
    lookupName: 'CalculationTypeName',
    load: (signal?: AbortSignal) => MasterDataService.getAllCalculationTypes(signal),
  },
] as const;

function rowValue(row: Row, key: string) {
  const match = Object.keys(row).find((name) => name.toLowerCase() === key.toLowerCase());
  return match ? row[match] : undefined;
}

function serviceAgencyChargeRows(rows: Row[], lookupRows: Row[][], hiddenColumns: string[] = []) {
  const lookups = serviceAgencyChargeLookups.map((lookup, index) =>
    new Map(
      lookupRows[index].map((row) => [
        String(rowValue(row, lookup.lookupId)),
        rowValue(row, lookup.lookupName),
      ]),
    ),
  );
  const hidden = new Set(hiddenColumns.map((column) => column.toLowerCase()));
  return rows.map((row) => {
    const translated: Row = {};
    for (const [column, value] of Object.entries(row)) {
      const lookupIndex = serviceAgencyChargeLookups.findIndex(
        (lookup) => lookup.source.toLowerCase() === column.toLowerCase(),
      );
      if (lookupIndex >= 0) {
        const lookup = serviceAgencyChargeLookups[lookupIndex];
        const nameKey =
          Object.keys(row).find((name) => name.toLowerCase() === lookup.name.toLowerCase()) ??
          lookup.name;
        const existingName = rowValue(row, lookup.name);
        translated[nameKey] =
          existingName ?? lookups[lookupIndex].get(String(value)) ?? '';
      } else if (!hidden.has(column.toLowerCase())) {
        translated[column] = value;
      }
    }
    return translated;
  });
}

export function configRows(result: unknown): Row[] {
  if (Array.isArray(result))
    return result.filter((row): row is Row => !!row && typeof row === 'object');
  if (result && typeof result === 'object') {
    const nested = Object.values(result).find(Array.isArray);
    return nested ? configRows(nested) : [result as Row];
  }
  return [];
}
function recordId(row: Row, key: string) {
  const match = Object.keys(row).find((name) => name.toLowerCase() === key.toLowerCase());
  return Number(match ? row[match] : 0);
}

export default function ConfigCrudComponent({ resourceKey }: { resourceKey: string }) {
  const resource = configResources[resourceKey];
  const isServiceRoleMaster = resourceKey === 'serviceRoleMaster';
  const cache = useQueryClient();
  const [searchOperation, setSearchOperation] = useState<OperationKey>(resource.list);
  const [searchFieldVersion, setSearchFieldVersion] = useState(0);
  const [search, setSearch] = useState<{ operation: OperationKey; values: Values }>({
    operation: resource.list,
    values: {},
  });
  const [editor, setEditor] = useState<{
    mode: 'create' | 'view' | 'edit' | 'delete';
    id: number;
  } | null>(null);
  const [message, setMessage] = useState('');
  const list = useQuery({
    queryKey: ['config', resourceKey, 'list', search],
    queryFn: async ({ signal }) =>
      configRows((await configOperations[search.operation].run(search.values, signal)).Result),
    retry: false,
  });
  const chargeLookups = useQueries({
    queries: serviceAgencyChargeLookups.map((lookup) => ({
      queryKey: ['config-lookups', 'service-agency-charge', lookup.name],
      queryFn: async ({ signal }) => configRows((await lookup.load(signal)).Result),
      enabled: resourceKey === 'serviceAgencyCharge',
      retry: false,
    })),
  });
  const gridRows = useMemo(() => {
    const columns = resource.columns;
    if (columns) {
      return list.data?.map((row) =>
        Object.fromEntries(
          columns.map((column) => [column, formatAuditDate(rowValue(row, column), column)]),
        ),
      );
    }
    if (resourceKey === 'serviceAgencyCharge') {
      return serviceAgencyChargeRows(
        list.data ?? [],
        chargeLookups.map((query) => query.data ?? []),
        resource.hiddenColumns,
      );
    }
    const hidden = new Set(resource.hiddenColumns?.map(column => column.toLowerCase()));
    return list.data?.map(row => Object.fromEntries(
      Object.entries(row)
        .filter(([column]) => !hidden.has(column.toLowerCase()))
        .map(([column, value]) => [
          column,
          resourceKey === 'tdsMaster' &&
          column.toLowerCase() === 'ispanavailable' &&
          typeof value === 'boolean'
            ? value
              ? 'Yes'
              : 'No'
            : formatAuditDate(value, column),
        ]),
    ));
  }, [
    list.data,
    resource.columns,
    resource.hiddenColumns,
    resourceKey,
    chargeLookups[0]?.data,
    chargeLookups[1]?.data,
    chargeLookups[2]?.data,
    chargeLookups[3]?.data,
  ]);
  const failedChargeLookup =
    resourceKey === 'serviceAgencyCharge'
      ? chargeLookups.find((query) => query.isError)
      : undefined;
  const loadingChargeLookups =
    resourceKey === 'serviceAgencyCharge' && chargeLookups.some((query) => query.isPending);
  async function saved(message: string, keepOpen: boolean) {
    if (!keepOpen) {
      setEditor(null);
      setMessage(message);
    }
    await cache.invalidateQueries({ queryKey: ['config', resourceKey] });
  }
  const searchFields = (
    <ConfigFields
      key={`${searchOperation}-${searchFieldVersion}`}
      fields={configOperations[searchOperation].fields}
    />
  );
  return (
    <section
      className={`card master-data-page${resourceKey === 'serviceAgencyCharge' ? ' service-agency-charge-page' : ''}${resourceKey === 'commissionDistributionSetup' ? ' commission-distribution-setup-page' : ''}`}
    >
      <div className="page-heading">
        <div>
          <p className="eyebrow">Configuration</p>
          <h1>{resource.title}</h1>
        </div>
        <button type="button" onClick={() => setEditor({ mode: 'create', id: 0 })}>
          Create {resource.singular}
        </button>
      </div>
      {message && (
        <p className="notice success" role="status">
          {message}
        </p>
      )}
      <form
        className={`master-form${resourceKey === 'serviceAgencyCharge' ? ' service-agency-charge-search' : ''}${resourceKey === 'commissionDistributionSetup' ? ' commission-distribution-setup-search' : ''}${isServiceRoleMaster ? ' service-role-master-search' : ''}`}
        onSubmit={(event) => {
          event.preventDefault();
          setSearch({
            operation: searchOperation,
            values: readValues(event.currentTarget, configOperations[searchOperation].fields),
          });
        }}
      >
        {isServiceRoleMaster && searchFields}
        <div className="master-toolbar">
          {!isServiceRoleMaster && <label>
            Search by
            <select
              value={searchOperation}
              onChange={(event) => setSearchOperation(event.target.value as OperationKey)}
            >
              <option value={resource.list}>All records</option>
              {resource.active !== resource.list && (
                <option value={resource.active}>Active records</option>
              )}
              {resource.detail !== resource.list && <option value={resource.detail}>ID</option>}
              {resource.searches.map((item) => (
                <option key={item.operation} value={item.operation}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>}
          <button type="submit">Search</button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setSearchOperation(resource.list);
              setSearch({ operation: resource.list, values: {} });
              setSearchFieldVersion((version) => version + 1);
            }}
          >
            Reset
          </button>
          <button type="button" className="secondary" onClick={() => void list.refetch()}>
            Refresh
          </button>
        </div>
        {!isServiceRoleMaster && searchFields}
      </form>
      {list.isPending || loadingChargeLookups ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} retry={() => void list.refetch()} />
      ) : failedChargeLookup ? (
        <ErrorState
          error={failedChargeLookup.error}
          retry={() => void failedChargeLookup.refetch()}
        />
      ) : (
        <DataTable
          data={gridRows}
          name={resource.title}
          renderActions={(row) => {
            const id = recordId(row, resource.id);
            return (
              <div className="master-actions">
                <button
                  type="button"
                  className="master-action view"
                  disabled={!id}
                  onClick={() => setEditor({ mode: 'view', id })}
                 data-grid-icon="true" aria-label="View" title="View">
                  <VisibilityOutlinedIcon fontSize="small" /></button>
                <button
                  type="button"
                  className="master-action edit"
                  disabled={!id}
                  onClick={() => setEditor({ mode: 'edit', id })}
                 data-grid-icon="true" aria-label="Edit" title="Edit">
                  <EditOutlinedIcon fontSize="small" /></button>
                <button
                  type="button"
                  className="master-action delete"
                  disabled={!id}
                  onClick={() => setEditor({ mode: 'delete', id })}
                 data-grid-icon="true" aria-label="Delete" title="Delete">
                  <DeleteOutlineIcon fontSize="small" /></button>
              </div>
            );
          }}
        />
      )}
      {editor && (
        <ConfigEditor
          key={`${editor.mode}-${editor.id}`}
          resource={resource}
          resourceKey={resourceKey}
          {...editor}
          close={() => setEditor(null)}
          saved={saved}
        />
      )}
    </section>
  );
}

function ConfigEditor({
  resource,
  resourceKey,
  mode,
  id,
  close,
  saved,
}: {
  resource: ConfigResource;
  resourceKey: string;
  mode: 'create' | 'view' | 'edit' | 'delete';
  id: number;
  close: () => void;
  saved: (message: string, keepOpen: boolean) => Promise<void>;
}) {
  const keepOpen = resourceKey === 'roleDashboardCardMaster' && mode === 'create';
  const [success, setSuccess] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const detail = useQuery({
    queryKey: ['config', resourceKey, 'detail', id],
    enabled: mode === 'view' || mode === 'edit',
    retry: false,
    queryFn: async ({ signal }) =>
      configRows(
        (
          await configOperations[resource.detail].run(
            { [configOperations[resource.detail].fields[0].key]: id },
            signal,
          )
        ).Result,
      )[0],
  });
  const operation =
    mode === 'create' ? resource.create : mode === 'delete' ? resource.remove : resource.update;
  const fields = configOperations[operation].fields.filter((field) => field.key !== resource.id);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setSuccess('');
    setError(undefined);
    try {
      const values =
        mode === 'delete'
          ? { [configOperations[operation].fields[0].key]: id }
          : readValues(event.currentTarget, fields);
      if (mode === 'edit') values[resource.id] = id;
      await configOperations[operation].run(values);
      const resultMessage = `${title(resource.singular)} ${mode === 'create' ? 'created' : mode === 'edit' ? 'updated' : 'deleted'}.`;
      await saved(resultMessage, keepOpen);
      if (keepOpen) setSuccess(resultMessage);
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }
  const heading = `${mode === 'view' ? 'View' : title(mode)} ${resource.singular}`;
  const detailRow = detail.data ?? {};
  const detailFields = resource.detailFields ?? Object.keys(detailRow)
    .filter((key) => !/password|token/i.test(key));
  return (
    <CreatePanelDialog
      create
      title={heading}
      onClose={() => {
        if (!pending && !keepOpen) close();
      }}
    >
      <section className="card gateway-editor">
        <button type="button" className="secondary" disabled={pending} onClick={close}>
          Close
        </button>
        <h2>{heading}</h2>
        {success && <p className="notice success" role="status">{success}</p>}
        {error != null && <ErrorState error={error} />}
        {(mode === 'view' || mode === 'edit') && detail.isPending ? (
          <Loading />
        ) : (mode === 'view' || mode === 'edit') && detail.isError ? (
          <ErrorState error={detail.error} retry={() => void detail.refetch()} />
        ) : (mode === 'view' || mode === 'edit') && !detail.data ? (
          <p>Record not found.</p>
        ) : mode === 'view' ? (
          <dl className="master-details">
            {detailFields.map((key) => (
                <div key={key}>
                  <dt>{title(key)}</dt>
                  <dd>
                    {resourceKey === 'serviceRoleMaster' && key === 'ServiceIcon'
                      ? <ServiceIcon value={rowValue(detailRow, key)} />
                      : textValue(rowValue(detailRow, key)) || '—'}
                  </dd>
                </div>
              ))}
          </dl>
        ) : (
          <form className="master-form" onSubmit={submit} onChange={() => setSuccess('')}>
            {mode === 'delete' ? (
              <p>
                Delete {resource.singular} {id}?
              </p>
            ) : (
              <ConfigFields fields={fields} initial={detail.data} />
            )}
            <button type="submit" disabled={pending || !!success}>
              {pending ? 'Saving...' : mode === 'delete' ? 'Confirm delete' : 'Save'}
            </button>
          </form>
        )}
      </section>
    </CreatePanelDialog>
  );
}

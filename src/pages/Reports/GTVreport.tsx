import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '../../components/DataTable';
import { ErrorState, Loading } from '../../components/Status';
import { ReportService, type ServiceWiseGTVReportRequest } from '../../services/ReportService';
import { records, today } from '../Wallet/payinRequests';
import '../Masters/MasterDataCrudPage.css';
import '../Wallet/PayinRequestList.css';

const ids = [
  ['ServiceId', 'Service ID'],
  ['AgencyId', 'Agency ID'],
  ['UserMasterId', 'User master ID'],
  ['UserTypeId', 'User type ID'],
] as const;

export default function GTVreport() {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [filters, setFilters] = useState<ServiceWiseGTVReportRequest>();
  const report = useQuery({
    queryKey: ['service-wise-gtv', filters],
    enabled: !!filters,
    queryFn: async ({ signal }) => {
      const response = await ReportService.getServiceWiseGTVReport(filters!, signal);
      const result = response.Result ?? response;
      const rows = records(result);
      if (!rows.length && result && typeof result === 'object' && 'Data' in result) {
        return records(result.Data);
      }
      return rows;
    },
  });

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next: ServiceWiseGTVReportRequest = {
      FromDate: from ? from + 'T00:00:00' : null,
      ToDate: to ? to + 'T23:59:59' : null,
      TxnPlatform: String(data.get('TxnPlatform') ?? '').trim() || null,
    };
    for (const [key] of ids) next[key] = data.get(key) ? Number(data.get(key)) : null;
    if (JSON.stringify(next) === JSON.stringify(filters)) void report.refetch();
    else setFilters(next);
  }

  return (
    <section className="master-data-page payin-request-page">
      <div className="page-heading">
        <h1>GTV Report</h1>
      </div>
      <form className="card master-form" onSubmit={search}>
        <div className="payin-search-grid">
          <label className="master-field">
            From date
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="master-field">
            To date
            <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </label>
          {ids.map(([key, label]) => (
            <label className="master-field" key={key}>
              {label}
              <input
                type="number"
                name={key}
                min="0"
                max={key === 'UserMasterId' ? Number.MAX_SAFE_INTEGER : 2147483647}
              />
            </label>
          ))}
          <label className="master-field">
            Transaction platform
            <input name="TxnPlatform" />
          </label>
        </div>
        <div className="button-row">
          <button className="primary-btn" disabled={report.isFetching}>
            Search
          </button>
        </div>
      </form>
      {report.isFetching ? (
        <Loading />
      ) : report.isError ? (
        <ErrorState error={report.error} />
      ) : (
        report.data && <DataTable name="GTV Report" data={report.data} />
      )}
    </section>
  );
}

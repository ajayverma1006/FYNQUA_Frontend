import { useQuery } from '@tanstack/react-query';
import { ReportService, type ServiceWiseGTVReportRequest } from '../services/ReportService';
import { records } from '../pages/Wallet/payinRequests';
import { ErrorState, Loading } from './Status';
import './GtvSummary.css';

export function useGtv(filters?: ServiceWiseGTVReportRequest) {
  return useQuery({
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
}

export function DashboardGtv({ userId, day }: { userId: number; day: string }) {
  const report = useGtv({
    UserMasterId: userId,
    FromDate: day + 'T00:00:00',
    ToDate: day + 'T23:59:59',
    ServiceId: null,
    AgencyId: null,
    UserTypeId: null,
    TxnPlatform: null,
  });
  return (
    <section className="card" id="dashboard-gtv" data-card-id="dashboard-gtv">
      {report.isPending ? (
        <Loading />
      ) : report.isError ? (
        <ErrorState error={report.error} retry={() => void report.refetch()} />
      ) : (
        <GtvSummary rows={report.data} />
      )}
    </section>
  );
}

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function GtvSummary({ rows }: { rows: Record<string, unknown>[] }) {
  const services = new Map<string, number>();
  let total = 0;
  for (const row of rows) {
    const raw = row.GTV ?? row.Gtv ?? row.TotalGTV;
    const value = typeof raw === 'string' && raw.trim() ? Number(raw.replaceAll(',', '')) : raw;
    if (typeof value !== 'number' || !Number.isFinite(value))
      return <p role="status">GTV summary unavailable for these records.</p>;
    const service = String(row.ServiceName ?? '').trim() || 'Unspecified';
    const paise = Math.round(value * 100);
    services.set(service, (services.get(service) ?? 0) + paise);
    total += paise;
  }
  if (!rows.length) return <p role="status">No GTV records for this period.</p>;
  const ranked = [...services].sort((a, b) => b[1] - a[1]);
  const showShares = total > 0 && ranked.every(([, value]) => value >= 0);
  return (
    <div className="gtv-summary">
      <div className="gtv-total">
        <h2>Gross transaction value (GTV)</h2>
        <strong>{money.format(total / 100)}</strong>
        <span>
          {services.size} {services.size === 1 ? 'service' : 'services'}
        </span>
      </div>
      <div className="gtv-services">
        <h3>Top services by GTV</h3>
        {ranked.slice(0, 3).map(([name, value]) => {
          const share = (value / total) * 100;
          return (
            <div key={name}>
              <div className="gtv-line">
                <span>{name}</span>
                <b>{money.format(value / 100)}</b>
                {showShares && <small>{Number(share.toFixed(1))}%</small>}
              </div>
              {showShares && (
                <div className="gtv-track">
                  <div style={{ width: share + '%' }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

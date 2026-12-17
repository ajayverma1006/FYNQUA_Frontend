import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '../../components/DataTable';
import { ErrorState, Loading } from '../../components/Status';
import { ReportService } from '../../services/ReportService';
import { records, today } from '../Wallet/payinRequests';
import '../Masters/MasterDataCrudPage.css';
import './CashholdingRepost.css';

function previousDay(date: string) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

export default function CashholdingRepost() {
  const [date, setDate] = useState('');
  const balanceDate = date && previousDay(date);
  const report = useQuery({
    queryKey: ['date-wise-available-limit', date],
    enabled: !!date,
    queryFn: async ({ signal }) => {
      const response = await ReportService.getDateWiseAvailableLimit(
        { BalancedDate: date + 'T00:00:00' },
        signal,
      );
      const result = response.Result;
      const rows = records(
        result && typeof result === 'object' && 'Data' in result ? result.Data : result,
      );
      return rows.map((row) =>
        Object.fromEntries(
          Object.entries(row)
            .filter(
              ([key]) =>
                !/^(BalanceId|UserMasterId|Organn?i[sz]ationName)$/i.test(
                  key.replace(/[\s_-]/g, ''),
                ),
            )
            .map(([key, value]) => [
              key,
              /^balanced[\s_-]*date$/i.test(key) && typeof value === 'string'
                ? value.replace(/^(\d{4}-\d{2}-\d{2})T.*$/, '$1')
                : value,
            ]),
        ),
      );
    },
  });

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = String(new FormData(event.currentTarget).get('date'));
    if (selected === date) void report.refetch();
    else setDate(selected);
  }

  return (
    <section className="master-data-page">
      <div className="page-heading">
        <h1>Cash holding report</h1>
      </div>
      <form className="card cash-holding-search" onSubmit={search}>
        <label htmlFor="cash-balance-date">Balance date</label>
        <input id="cash-balance-date" type="date" name="date" defaultValue={today()} required />
        <button className="primary-btn" disabled={report.isFetching}>
          Search
        </button>
      </form>
      {report.isFetching ? (
        <Loading />
      ) : report.isError ? (
        <ErrorState error={report.error} retry={() => void report.refetch()} />
      ) : (
        report.data && (
          <section className="card">
            <h2>Available limits for {balanceDate}</h2>
            <DataTable key={date} name={'Cash holding ' + balanceDate} data={report.data} />
          </section>
        )
      )}
    </section>
  );
}

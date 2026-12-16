export const dashboardCards = {
  'dashboard-gtv': 'GTV summary',
  'dashboard-total-commission': 'Total commission earned',
  'dashboard-total-transactions': 'Total transactions',
  'dashboard-transaction-amount': 'Transaction amount',
  'dashboard-transaction-trend': 'Transaction trend',
  'dashboard-top-transactions': 'Top 10 transactions',
  'dashboard-daybook': 'Daybook',
} as const;
export type DashboardCardId = keyof typeof dashboardCards;
export type DashboardCardPermissions = Partial<Record<DashboardCardId, boolean>>;

export function dashboardPermissions(cardIds: unknown[]): DashboardCardPermissions {
  const enabled = new Set(
    cardIds.map((id) => (typeof id === 'string' ? id.trim().toLowerCase() : '')),
  );
  return Object.fromEntries(Object.keys(dashboardCards).map((id) => [id, enabled.has(id)]));
}

import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import { UserMgrService } from '../../services/UserMgrservice';
import { ErrorState, Loading } from '../../components/Status';
import { detailSteps, fieldValue, recordId, rows, type Row } from './userWizardData';

const sections = {
  Address: {
    load: detailSteps[0].get,
    fields: {
      'Address type': 'AddressTypeName|AddressTypeId',
      'Address line 1': 'Address1',
      'Address line 2': 'Address2',
      'Address line 3': 'Address3',
      City: 'CityName|City',
      State: 'StateName|State',
      Pincode: 'Pincode',
    },
  },
  KYC: {
    load: detailSteps[1].get,
    fields: {
      Document: 'KycTypeName|KycName|KycID',
      'Document number': 'DocumentNo',
      'Rejection reason': 'RejectedReason',
    },
  },
  'Bank account': {
    load: detailSteps[2].get,
    fields: {
      Bank: 'BankName|BankId',
      'Account holder': 'AccountName',
      'Account number': 'AccountNo',
      IFSC: 'IfscCode',
    },
  },
  Configuration: {
    load: detailSteps[3].get,
    fields: {
      Plan: 'PlanName|PlanId',
      'Minimum transaction': 'MinTxn',
      'Maximum transaction': 'MaxTxn',
      'Charge type': 'ChargeTypeName|ChargeTypeOn',
      'Maximum pay-in amount': 'MaxPayinamount',
      'Maximum pay-in count': 'MaxNoofcountPayin',
      'Same amount pay-in allowed': 'SameAmountPayinAllowed',
    },
  },
  'Parent Mapping': {
    load: UserMgrService.getUserMasterById,
    fields: {
      Parent: 'ParentName|ParentUserName|ParentId',
      'Master distributor': 'MasterDistributorName',
      Distributor: 'DistributorName',
    },
  },
  'Other Detail': {
    load: detailSteps[4].get,
    fields: {
      PAN: 'Pancard',
      Aadhaar: 'AadharCard|AadhaarCard',
      GSTIN: 'GSTNo',
    },
  },
  'Wallet Detail': {
    load: (id: number, signal: AbortSignal) =>
      UserMgrService.getUserWallets({ UserMasterId: id, Status: 0 }, signal),
    fields: {
      'Available limit': 'AvailableLimit',
      'Threshold limit': 'ThresoldLimit|ThresholdLimit',
    },
  },
};

type Section = keyof typeof sections;
const sensitive = new Set([
  'DocumentNo',
  'AccountNo',
  'Pancard',
  'AadharCard',
  'AadhaarCard',
  'GSTNo',
]);

function display(row: Row, keys: string) {
  for (const key of keys.split('|')) {
    const value = fieldValue(row, key);
    if (value == null || typeof value === 'object' || !String(value).trim()) continue;
    const text = String(value).trim();
    if (sensitive.has(key)) return '•••• ' + (text.length > 4 ? text.slice(-4) : '');
    if (key === 'SameAmountPayinAllowed') return ['1', 'true'].includes(text) ? 'Yes' : 'No';
    if (key === 'ParentId' && text === '0') continue;
    return text;
  }
}

export default function ProfileTabs({
  userId,
  userType,
  children,
}: {
  userId: number;
  userType: number;
  children: ReactNode;
}) {
  const [selected, select] = useState<Section | 'User'>('User');
  const tabs: (Section | 'User')[] = ['User'];
  if ([0, 1, 2, 3, 4, 5].includes(userType)) {
    tabs.push('Address', 'KYC');
    if (userType >= 3) tabs.push('Bank account', 'Configuration');
    if (userType >= 4) tabs.push('Parent Mapping');
    tabs.push('Other Detail');
    if (userType >= 3) tabs.push('Wallet Detail');
  }
  const current = tabs.includes(selected) ? selected : 'User';
  const section = current === 'User' ? null : sections[current];
  const query = useQuery({
    queryKey: ['my-profile-detail', userId, userType, current],
    enabled: !!section && userId > 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!section || !userId) return [];
      const result = await section.load(userId, signal);
      return rows(result.Result).flatMap((row) => {
        const owner = recordId(row, 'UserMasterId');
        if (owner && owner !== userId) return [];
        const entries = Object.entries(section.fields)
          .map(([label, keys]) => [label, display(row, keys)] as const)
          .filter(([, value]) => value);
        if (!entries.length) return [];
        const status = display(row, 'StatusName');
        if (status && current !== 'Parent Mapping') entries.push(['Status', status]);
        return [entries];
      });
    },
  });
  return (
    <>
      <Tabs
        className="mp-tabs"
        value={current}
        onChange={(_, tab) => select(tab)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Profile sections"
      >
        {tabs.map((tab, i) => (
          <Tab
            key={tab}
            value={tab}
            id={'mp-tab-' + i}
            aria-controls="mp-panel"
            label={
              <>
                <span>{i + 1}</span>
                {tab}
              </>
            }
          />
        ))}
      </Tabs>
      <div role="tabpanel" id="mp-panel" aria-labelledby={'mp-tab-' + tabs.indexOf(current)}>
        {!section ? (
          children
        ) : (
          <section className="card mp-section">
            <h2>{current}</h2>
            {!userId ? (
              <p>Account ID unavailable. Refresh your profile to try again.</p>
            ) : query.isPending ? (
              <Loading />
            ) : query.isError ? (
              <ErrorState error={query.error} retry={() => void query.refetch()} />
            ) : !query.data.length ? (
              <p>No details recorded.</p>
            ) : (
              query.data.map((entries, index) => (
                <dl key={index}>
                  {entries.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              ))
            )}
          </section>
        )}
      </div>
    </>
  );
}

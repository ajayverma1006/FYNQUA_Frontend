import {
  ConfigService,
  type RoleDashboardCardMasterInsertRequest,
  type RoleDashboardCardMasterUpdateRequest,
  type RoleDashboardCardMasterGetListRequest,
  type ServiceRoleMasterInsertRequest,
  type ServiceRoleMasterUpdateRequest,
  type ServiceRoleMasterGetListRequest,
  type CreateTdsMasterRequest,
  type UpdateTdsMasterRequest,
  type GetTdsMasterRequest,
  type CreateServiceAgencyChargeRequest,
  type UpdateServiceAgencyChargeRequest,
  type GetServiceAgencyChargeRequest,
  type CreateCodePrefixRequest,
  type UpdateCodePrefixRequest,
  type GetCodePrefixRequest,
  type GetServicePolicyRequest,
  type AddTxnslabRequest,
  type CreateTopupChargeRequest,
  type UpdateTopupChargeRequest,
  type CreateCommissionDistributionRequest,
  type UpdateCommissionDistributionRequest,
  type CreateCommissionDistributionSetupRequest,
  type UpdateCommissionDistributionSetupRequest,
  type GetCommissionDistributionSetupRequest,
  type CreateTransactionSlabRequest,
  type UpdateTransactionSlabRequest,
} from '../../services/ConfigService';
import type { ApiResponse } from '../../core/types';
import { UserMgrService } from '../../services/UserMgrservice';
import { fieldValue, rows } from '../Usermanager/userWizardData';

export async function loadServiceRoleUserCodes(signal?: AbortSignal) {
  const response = await UserMgrService.getAllUserMasters(signal);
  return rows(response.Result)
    .filter((row) => Number(fieldValue(row, 'UserTypeId')) === 5)
    .map((row) => ({
      id: Number(fieldValue(row, 'UserMasterID')),
      code: String(fieldValue(row, 'UserCode') ?? '').trim() ||
        String(fieldValue(row, 'UserName') ?? '').trim(),
    }))
    .filter(({ id, code }) => Number.isSafeInteger(id) && id > 0 && code);
}

async function resolveServiceRoleUser(values: Values, required: boolean, signal?: AbortSignal) {
  const { UserCode, ...body } = values;
  const code = String(UserCode ?? '').trim().toLowerCase();
  if (!code) {
    if (required) throw new Error('Enter a user code.');
    return { ...body, UserId: null };
  }
  const users = await loadServiceRoleUserCodes(signal);
  const ids = new Set(users.filter((user) => user.code.toLowerCase() === code).map((user) => user.id));
  if (!ids.size) throw new Error('No eligible user found for that user code.');
  if (ids.size > 1) throw new Error('That user code matches more than one user.');
  return { ...body, UserId: [...ids][0] };
}

export type Values = Record<string, string | number | boolean | null>;
export type ConfigField = {
  key: string;
  type: string;
  nullable: boolean;
  lookup?: 'role';
  roleName?: string;
  excludedRoleNames?: string[];
};
export type ConfigOperation = {
  fields: ConfigField[];
  run: (values: Values, signal?: AbortSignal) => Promise<ApiResponse<unknown>>;
};
const serviceRoleId: ConfigField = { key: 'ServiceRoleId', type: 'integer', nullable: false };
const serviceRoleFields: ConfigField[] = [
  { key: 'ServiceId', type: 'integer', nullable: false },
  { key: 'RoleId', type: 'integer', nullable: false, lookup: 'role', roleName: 'Retailor' },
  { key: 'UserCode', type: 'string', nullable: false },
  { key: 'Status', type: 'integer', nullable: false },
  { key: 'Remarks', type: 'string', nullable: true },
];

const roleDashboardCardId: ConfigField = {
  key: 'RoleDashboardcardId',
  type: 'integer',
  nullable: false,
};
const roleDashboardCardFields: ConfigField[] = [
  {
    key: 'RoleId', type: 'integer', nullable: false, lookup: 'role',
    excludedRoleNames: ['API Admin', 'Partner Admin', 'Partner API'],
  },
  { key: 'DashboardCardId', type: 'string', nullable: true },
  { key: 'Status', type: 'integer', nullable: false },
];

export const configOperations = {
  RoleDashboardCardMasterInsert: {
    fields: roleDashboardCardFields,
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.roleDashboardCardMasterInsert(
        values as unknown as RoleDashboardCardMasterInsertRequest,
        signal,
      ),
  },
  RoleDashboardCardMasterUpdate: {
    fields: [roleDashboardCardId, ...roleDashboardCardFields],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.roleDashboardCardMasterUpdate(
        values as unknown as RoleDashboardCardMasterUpdateRequest,
        signal,
      ),
  },
  RoleDashboardCardMasterGetById: {
    fields: [roleDashboardCardId],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.roleDashboardCardMasterGetById(Number(values.RoleDashboardcardId), signal),
  },
  RoleDashboardCardMasterGetList: {
    fields: roleDashboardCardFields.map((field) => ({ ...field, nullable: true })),
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.roleDashboardCardMasterGetList(
        {
          RoleDashboardcardId: null,
          RoleId: null,
          DashboardCardId: null,
          Status: null,
          ...values,
        } as RoleDashboardCardMasterGetListRequest,
        signal,
      ),
  },
  RoleDashboardCardMasterDelete: {
    fields: [roleDashboardCardId],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.roleDashboardCardMasterDelete(Number(values.RoleDashboardcardId), signal),
  },
  ServiceRoleMasterInsert: {
    fields: serviceRoleFields,
    run: async (values: Values, signal?: AbortSignal) =>
      ConfigService.serviceRoleMasterInsert(
        await resolveServiceRoleUser(values, true, signal) as ServiceRoleMasterInsertRequest,
        signal,
      ),
  },
  ServiceRoleMasterUpdate: {
    fields: [serviceRoleId, ...serviceRoleFields],
    run: async (values: Values, signal?: AbortSignal) =>
      ConfigService.serviceRoleMasterUpdate(
        await resolveServiceRoleUser(values, true, signal) as ServiceRoleMasterUpdateRequest,
        signal,
      ),
  },
  ServiceRoleMasterGetById: {
    fields: [serviceRoleId],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.serviceRoleMasterGetById(Number(values.ServiceRoleId), signal),
  },
  ServiceRoleMasterGetList: {
    fields: serviceRoleFields
      .filter((field) => field.key !== 'Remarks')
      .map((field) => ({ ...field, nullable: true })),
    run: async (values: Values, signal?: AbortSignal) =>
      ConfigService.serviceRoleMasterGetList(
        {
          ServiceRoleId: null, ServiceId: null, RoleId: null, Status: null,
          ...await resolveServiceRoleUser(values, false, signal),
        } as ServiceRoleMasterGetListRequest,
        signal,
      ),
  },
  ServiceRoleMasterDelete: {
    fields: [serviceRoleId],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.serviceRoleMasterDelete(Number(values.ServiceRoleId), signal),
  },
  CreateTdsMaster: {
    fields: [
      { key: 'IsPanAvailable', type: 'boolean', nullable: false },
      { key: 'TdsRate', type: 'number', nullable: false },
      { key: 'Remarks', type: 'string', nullable: true },
      { key: 'Stratus', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createTdsMaster(values as unknown as CreateTdsMasterRequest, signal),
  },
  UpdateTdsMaster: {
    fields: [
      { key: 'TdsRateId', type: 'integer', nullable: false },
      { key: 'IsPanAvailable', type: 'boolean', nullable: false },
      { key: 'TdsRate', type: 'number', nullable: false },
      { key: 'Remarks', type: 'string', nullable: true },
      { key: 'Stratus', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateTdsMaster(values as unknown as UpdateTdsMasterRequest, signal),
  },
  DeleteTdsMaster: {
    fields: [{ key: 'tdsRateId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.deleteTdsMaster(Number(values.tdsRateId), signal),
  },
  GetTdsMasterByID: {
    fields: [{ key: 'tdsRateId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTdsMasterById(Number(values.tdsRateId), signal),
  },
  GetTdsMasters: {
    fields: [
      { key: 'IsPanAvailable', type: 'boolean', nullable: true },
      { key: 'Stratus', type: 'integer', nullable: true },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTdsMasters({ IsPanAvailable: null, Stratus: null, ...values } as GetTdsMasterRequest, signal),
  },
  CreateServiceAgencyCharge: {
    fields: [
      { key: 'AgencyID', type: 'integer', nullable: true },
      { key: 'ServiceID', type: 'integer', nullable: true },
      { key: 'SlabTypeId', type: 'integer', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'FromAmount', type: 'number', nullable: false },
      { key: 'ToAmount', type: 'number', nullable: false },
      { key: 'CalculationValue', type: 'number', nullable: false },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createServiceAgencyCharge(values as unknown as CreateServiceAgencyChargeRequest, signal),
  },
  UpdateServiceAgencyCharge: {
    fields: [
      { key: 'MappingId', type: 'integer', nullable: false },
      { key: 'AgencyID', type: 'integer', nullable: true },
      { key: 'ServiceID', type: 'integer', nullable: true },
      { key: 'SlabTypeId', type: 'integer', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'FromAmount', type: 'number', nullable: false },
      { key: 'ToAmount', type: 'number', nullable: false },
      { key: 'CalculationValue', type: 'number', nullable: false },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateServiceAgencyCharge(values as unknown as UpdateServiceAgencyChargeRequest, signal),
  },
  DeleteServiceAgencyCharge: {
    fields: [{ key: 'MappingId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) => ConfigService.deleteServiceAgencyCharge(Number(values.MappingId), signal),
  },
  GetServiceAgencyChargeByID: {
    fields: [{ key: 'MappingId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getServiceAgencyChargeById(Number(values.MappingId), signal),
  },
  GetServiceAgencyCharges: {
    fields: [
      { key: 'AgencyID', type: 'integer', nullable: true },
      { key: 'ServiceID', type: 'integer', nullable: true },
      { key: 'SlabTypeId', type: 'integer', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'Status', type: 'integer', nullable: true },
    ],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getServiceAgencyCharges(
      { AgencyID: null, ServiceID: null, SlabTypeId: null, CalculationTypeId: null, Status: null, ...values } as GetServiceAgencyChargeRequest, signal),
  },
  GetActiveServiceAgencyCharges: {
    fields: [],
    run: (_values: Values, signal?: AbortSignal) => ConfigService.getServiceAgencyCharges(
      { AgencyID: null, ServiceID: null, SlabTypeId: null, CalculationTypeId: null, Status: 1 }, signal),
  },

  CreateCodePrefix: {
    fields: [
      { key: 'OrganizationId', type: 'integer', nullable: false },
      { key: 'ApplicationId', type: 'integer', nullable: false },
      { key: 'CodePrefix', type: 'string', nullable: true },
      { key: 'CodeLngth', type: 'string', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createCodePrefix(values as unknown as CreateCodePrefixRequest, signal),
  },
  UpdateCodePrefix: {
    fields: [
      { key: 'Id', type: 'integer', nullable: false },
      { key: 'OrganizationId', type: 'integer', nullable: false },
      { key: 'ApplicationId', type: 'integer', nullable: false },
      { key: 'CodePrefix', type: 'string', nullable: true },
      { key: 'CodeLngth', type: 'string', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateCodePrefix(values as unknown as UpdateCodePrefixRequest, signal),
  },
  DeleteCodePrefix: {
    fields: [{ key: 'Id', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) => ConfigService.deleteCodePrefix(Number(values.Id), signal),
  },
  GetCodePrefixes: {
    fields: [
      { key: 'Id', type: 'integer', nullable: true },
      { key: 'OrganizationId', type: 'integer', nullable: true },
      { key: 'ApplicationId', type: 'integer', nullable: true },
      { key: 'CodePrefix', type: 'string', nullable: true },
      { key: 'Status', type: 'integer', nullable: true },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCodePrefixes({ Id: null, OrganizationId: null, ApplicationId: null, CodePrefix: null, Status: null, ...values } as GetCodePrefixRequest, signal),
  },
  GetActiveCodePrefix: {
    fields: [
      { key: 'OrganizationId', type: 'integer', nullable: false },
      { key: 'ApplicationId', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getActiveCodePrefix(Number(values.OrganizationId), Number(values.ApplicationId), signal),
  },
  GetServicePolicy: {
    fields: [
      { key: 'ServiceId', type: 'integer', nullable: false },
      { key: 'Agencyid', type: 'integer', nullable: false },
      { key: 'PolicyId', type: 'integer', nullable: false },
      { key: 'PolicyKey', type: 'string', nullable: true },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getServicePolicy(values as unknown as GetServicePolicyRequest, signal),
  },
  AddTransacttionSlab: {
    fields: [
      { key: 'PlanId', type: 'integer', nullable: false },
      { key: 'AgencyID', type: 'integer', nullable: false },
      { key: 'ServiceID', type: 'integer', nullable: false },
      { key: 'FromAmount', type: 'number', nullable: false },
      { key: 'ToAmount', type: 'number', nullable: false },
      { key: 'SlabType', type: 'integer', nullable: false },
      { key: 'CalculationType', type: 'integer', nullable: false },
      { key: 'CalculationValue', type: 'number', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.addTransacttionSlab(values as unknown as AddTxnslabRequest, signal),
  },
  CreateTopupCharge: {
    fields: [
      { key: 'FromAmount', type: 'number', nullable: true },
      { key: 'Toamount', type: 'number', nullable: true },
      { key: 'SlabTypeId', type: 'integer', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'CalculationValue', type: 'number', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createTopupCharge(values as unknown as CreateTopupChargeRequest, signal),
  },
  UpdateTopupCharge: {
    fields: [
      { key: 'TopupChargeId', type: 'integer', nullable: false },
      { key: 'FromAmount', type: 'number', nullable: true },
      { key: 'Toamount', type: 'number', nullable: true },
      { key: 'SlabTypeId', type: 'integer', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'CalculationValue', type: 'number', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateTopupCharge(values as unknown as UpdateTopupChargeRequest, signal),
  },
  DeleteTopupCharge: {
    fields: [{ key: 'topupChargeId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.deleteTopupCharge(Number(values.topupChargeId), signal),
  },
  GetTopupChargeByID: {
    fields: [{ key: 'topupChargeId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTopupChargeById(Number(values.topupChargeId), signal),
  },
  GetAllTopupCharges: {
    fields: [],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getAllTopupCharges(signal),
  },
  GetActiveTopupCharges: {
    fields: [],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getActiveTopupCharges(signal),
  },
  GetTopupChargesBySlabTypeID: {
    fields: [{ key: 'slabTypeId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTopupChargesBySlabTypeId(Number(values.slabTypeId), signal),
  },
  GetTopupChargesByCalculationTypeID: {
    fields: [{ key: 'calculationTypeId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTopupChargesByCalculationTypeId(Number(values.calculationTypeId), signal),
  },
  CreateCommissionDistribution: {
    fields: [
      { key: 'AgencyId', type: 'integer', nullable: false },
      { key: 'ServiceId', type: 'integer', nullable: false },
      { key: 'PlanId', type: 'integer', nullable: true },
      { key: 'FromAmount', type: 'number', nullable: true },
      { key: 'Toamount', type: 'number', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'CalculationValue', type: 'number', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createCommissionDistribution(
        values as unknown as CreateCommissionDistributionRequest,
        signal,
      ),
  },
  UpdateCommissionDistribution: {
    fields: [
      { key: 'MarginConfigrationID', type: 'integer', nullable: false },
      { key: 'AgencyId', type: 'integer', nullable: false },
      { key: 'ServiceId', type: 'integer', nullable: false },
      { key: 'PlanId', type: 'integer', nullable: true },
      { key: 'FromAmount', type: 'number', nullable: true },
      { key: 'Toamount', type: 'number', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
      { key: 'CalculationValue', type: 'number', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateCommissionDistribution(
        values as unknown as UpdateCommissionDistributionRequest,
        signal,
      ),
  },
  DeleteCommissionDistribution: {
    fields: [{ key: 'marginConfigrationID', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.deleteCommissionDistribution(Number(values.marginConfigrationID), signal),
  },
  GetCommissionDistributionByID: {
    fields: [{ key: 'marginConfigrationID', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionById(Number(values.marginConfigrationID), signal),
  },
  GetAllCommissionDistributions: {
    fields: [],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getAllCommissionDistributions(signal),
  },
  GetActiveCommissionDistributions: {
    fields: [],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getActiveCommissionDistributions(signal),
  },
  GetCommissionDistributionsByAgencyID: {
    fields: [{ key: 'agencyId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionsByAgencyId(Number(values.agencyId), signal),
  },
  GetCommissionDistributionsByServiceID: {
    fields: [{ key: 'serviceId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionsByServiceId(Number(values.serviceId), signal),
  },
  GetCommissionDistributionsByPlanID: {
    fields: [{ key: 'planId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionsByPlanId(Number(values.planId), signal),
  },
  GetCommissionDistributionsByAgencyService: {
    fields: [
      { key: 'agencyId', type: 'integer', nullable: false },
      { key: 'serviceId', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionsByAgencyService(
        Number(values.agencyId),
        Number(values.serviceId),
        signal,
      ),
  },
  CreateCommissionDistributionSetup: {
    fields: [
      { key: 'AgencyId', type: 'integer', nullable: false },
      { key: 'ServiceId', type: 'integer', nullable: false },
      { key: 'PlanId', type: 'integer', nullable: false },
      { key: 'CalculationTypeId', type: 'integer', nullable: false },
      { key: 'AgancyValue', type: 'number', nullable: false },
      { key: 'OrgValue', type: 'number', nullable: false },
      { key: 'MdsValue', type: 'number', nullable: false },
      { key: 'DSValue', type: 'number', nullable: false },
      { key: 'AgentValue', type: 'number', nullable: false },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createCommissionDistributionSetup(
        values as unknown as CreateCommissionDistributionSetupRequest,
        signal,
      ),
  },
  UpdateCommissionDistributionSetup: {
    fields: [
      { key: 'DistributionId', type: 'integer', nullable: false },
      { key: 'AgencyId', type: 'integer', nullable: false },
      { key: 'ServiceId', type: 'integer', nullable: false },
      { key: 'PlanId', type: 'integer', nullable: false },
      { key: 'CalculationTypeId', type: 'integer', nullable: false },
      { key: 'AgancyValue', type: 'number', nullable: false },
      { key: 'OrgValue', type: 'number', nullable: false },
      { key: 'MdsValue', type: 'number', nullable: false },
      { key: 'DSValue', type: 'number', nullable: false },
      { key: 'AgentValue', type: 'number', nullable: false },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateCommissionDistributionSetup(
        values as unknown as UpdateCommissionDistributionSetupRequest,
        signal,
      ),
  },
  DeleteCommissionDistributionSetup: {
    fields: [{ key: 'distributionId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.deleteCommissionDistributionSetup(Number(values.distributionId), signal),
  },
  GetCommissionDistributionSetupByID: {
    fields: [{ key: 'distributionId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionSetupById(Number(values.distributionId), signal),
  },
  GetCommissionDistributionSetups: {
    fields: [
      { key: 'AgencyId', type: 'integer', nullable: true },
      { key: 'ServiceId', type: 'integer', nullable: true },
      { key: 'PlanId', type: 'integer', nullable: true },
      { key: 'CalculationTypeId', type: 'integer', nullable: true },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getCommissionDistributionSetups(
        { AgencyId: null, ServiceId: null, PlanId: null, CalculationTypeId: null, ...values } as GetCommissionDistributionSetupRequest,
        signal,
      ),
  },
  CreateTransactionSlab: {
    fields: [
      { key: 'PlanId', type: 'integer', nullable: true },
      { key: 'AgencyID', type: 'integer', nullable: true },
      { key: 'ServiceID', type: 'integer', nullable: true },
      { key: 'FromAmount', type: 'number', nullable: true },
      { key: 'ToAmount', type: 'number', nullable: true },
      { key: 'SlabType', type: 'integer', nullable: true },
      { key: 'CalculationType', type: 'integer', nullable: true },
      { key: 'CalculationValue', type: 'number', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.createTransactionSlab(
        values as unknown as CreateTransactionSlabRequest,
        signal,
      ),
  },
  UpdateTransactionSlab: {
    fields: [
      { key: 'SlabId', type: 'integer', nullable: false },
      { key: 'PlanId', type: 'integer', nullable: true },
      { key: 'AgencyID', type: 'integer', nullable: true },
      { key: 'ServiceID', type: 'integer', nullable: true },
      { key: 'FromAmount', type: 'number', nullable: true },
      { key: 'ToAmount', type: 'number', nullable: true },
      { key: 'SlabType', type: 'integer', nullable: true },
      { key: 'CalculationType', type: 'integer', nullable: true },
      { key: 'CalculationValue', type: 'number', nullable: true },
      { key: 'Status', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.updateTransactionSlab(
        values as unknown as UpdateTransactionSlabRequest,
        signal,
      ),
  },
  DeleteTransactionSlab: {
    fields: [{ key: 'slabId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.deleteTransactionSlab(Number(values.slabId), signal),
  },
  GetTransactionSlabByID: {
    fields: [{ key: 'slabId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTransactionSlabById(Number(values.slabId), signal),
  },
  GetAllTransactionSlabs: {
    fields: [],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getAllTransactionSlabs(signal),
  },
  GetActiveTransactionSlabs: {
    fields: [],
    run: (values: Values, signal?: AbortSignal) => ConfigService.getActiveTransactionSlabs(signal),
  },
  GetTransactionSlabsByPlanID: {
    fields: [{ key: 'planId', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTransactionSlabsByPlanId(Number(values.planId), signal),
  },
  GetTransactionSlabsByAgencyID: {
    fields: [{ key: 'agencyID', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTransactionSlabsByAgencyId(Number(values.agencyID), signal),
  },
  GetTransactionSlabsByServiceID: {
    fields: [{ key: 'serviceID', type: 'integer', nullable: false }],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTransactionSlabsByServiceId(Number(values.serviceID), signal),
  },
  GetTransactionSlabsByAgencyService: {
    fields: [
      { key: 'agencyID', type: 'integer', nullable: false },
      { key: 'serviceID', type: 'integer', nullable: false },
    ],
    run: (values: Values, signal?: AbortSignal) =>
      ConfigService.getTransactionSlabsByAgencyService(
        Number(values.agencyID),
        Number(values.serviceID),
        signal,
      ),
  },
} satisfies Record<string, ConfigOperation>;
export type OperationKey = keyof typeof configOperations;
export type ConfigResource = {
  title: string;
  singular: string;
  id: string;
  columns?: string[];
  detailFields?: string[];
  hiddenColumns?: string[];
  list: OperationKey;
  active: OperationKey;
  create: OperationKey;
  update: OperationKey;
  detail: OperationKey;
  remove: OperationKey;
  searches: { label: string; operation: OperationKey }[];
};
export const configResources: Record<string, ConfigResource> = {
  roleDashboardCardMaster: {
    title: 'Role Dashboard Card Master',
    singular: 'role dashboard card',
    id: roleDashboardCardId.key,
    list: 'RoleDashboardCardMasterGetList',
    active: 'RoleDashboardCardMasterGetList',
    create: 'RoleDashboardCardMasterInsert',
    update: 'RoleDashboardCardMasterUpdate',
    detail: 'RoleDashboardCardMasterGetById',
    remove: 'RoleDashboardCardMasterDelete',
    hiddenColumns: ['RoleId', 'Status'],
    searches: [],
  },
  serviceRoleMaster: {
    title: 'Service Role Master',
    singular: 'service role',
    id: serviceRoleId.key,
    columns: ['ServiceRoleId', 'ServiceName', 'RoleName', 'UserName', 'StatusName', 'CreatedOn'],
    detailFields: [
      'ServiceRoleId', 'ServiceName', 'ServiceIcon', 'RoleName', 'StatusName',
      'Remarks', 'CreatedOn', 'CreatedBy', 'UpdatedOn', 'UpdatedBy',
    ],
    list: 'ServiceRoleMasterGetList',
    active: 'ServiceRoleMasterGetList',
    create: 'ServiceRoleMasterInsert',
    update: 'ServiceRoleMasterUpdate',
    detail: 'ServiceRoleMasterGetById',
    remove: 'ServiceRoleMasterDelete',
    searches: [],
  },
  tdsMaster: {
    title: 'TDS configuration',
    singular: 'TDS rate',
    id: 'TdsRateId',
    hiddenColumns: ['Stratus', 'Status', 'StatusName', 'CreatedBy', 'UpdatedBy'],
    list: 'GetTdsMasters',
    active: 'GetTdsMasters',
    create: 'CreateTdsMaster',
    update: 'UpdateTdsMaster',
    detail: 'GetTdsMasterByID',
    remove: 'DeleteTdsMaster',
    searches: [],
  },
  codePrefix: {
    title: 'Code prefixes',
    singular: 'code prefix',
    id: 'Id',
    list: 'GetCodePrefixes',
    active: 'GetActiveCodePrefix',
    create: 'CreateCodePrefix',
    update: 'UpdateCodePrefix',
    detail: 'GetCodePrefixes',
    remove: 'DeleteCodePrefix',
    searches: [],
  },
  topup: {
    title: 'Top-up charges',
    singular: 'top-up charge',
    id: 'TopupChargeId',
    hiddenColumns: ['Status', 'CalculationTypeId', 'SlabTypeId'],
    list: 'GetAllTopupCharges',
    active: 'GetActiveTopupCharges',
    create: 'CreateTopupCharge',
    update: 'UpdateTopupCharge',
    detail: 'GetTopupChargeByID',
    remove: 'DeleteTopupCharge',
    searches: [
      { label: 'Slab Type ID', operation: 'GetTopupChargesBySlabTypeID' },
      { label: 'Calculation Type ID', operation: 'GetTopupChargesByCalculationTypeID' },
    ],
  },
  serviceAgencyCharge: {
    title: 'Service agency charge setup',
    singular: 'service agency charge',
    id: 'MappingId',
    hiddenColumns: [
      'AgencyID',
      'ServiceID',
      'SlabTypeId',
      'CalculationTypeId',
      'ServiceTypeName',
      'Status',
      'CreatedBy',
      'UpdatedBy',
    ],
    list: 'GetServiceAgencyCharges',
    active: 'GetActiveServiceAgencyCharges',
    create: 'CreateServiceAgencyCharge',
    update: 'UpdateServiceAgencyCharge',
    detail: 'GetServiceAgencyChargeByID',
    remove: 'DeleteServiceAgencyCharge',
    searches: [],
  },
  commissionDistributionSetup: {
    title: 'Commission distribution setup',
    singular: 'commission distribution',
    id: 'DistributionId',
    hiddenColumns: [
      'AgencyId',
      'ServiceId',
      'PlanId',
      'CalculationTypeId',
      'Status',
      'CreatedBy',
      'CreatedByName',
      'CreatedByUserName',
      'UpdatedBy',
      'UpdatedByName',
      'UpdatedByUserName',
    ],
    list: 'GetCommissionDistributionSetups',
    active: 'GetCommissionDistributionSetups',
    create: 'CreateCommissionDistributionSetup',
    update: 'UpdateCommissionDistributionSetup',
    detail: 'GetCommissionDistributionSetupByID',
    remove: 'DeleteCommissionDistributionSetup',
    searches: [],
  },
  transaction: {
    title: 'Transaction slabs',
    singular: 'transaction slab',
    id: 'SlabId',
    hiddenColumns: ['PlanId', 'AgencyID', 'ServiceID', 'SlabType', 'CalculationType', 'Status'],
    list: 'GetAllTransactionSlabs',
    active: 'GetActiveTransactionSlabs',
    create: 'CreateTransactionSlab',
    update: 'UpdateTransactionSlab',
    detail: 'GetTransactionSlabByID',
    remove: 'DeleteTransactionSlab',
    searches: [
      { label: 'Plan ID', operation: 'GetTransactionSlabsByPlanID' },
      { label: 'Agency ID', operation: 'GetTransactionSlabsByAgencyID' },
      { label: 'Service ID', operation: 'GetTransactionSlabsByServiceID' },
      { label: 'Agency Service', operation: 'GetTransactionSlabsByAgencyService' },
    ],
  },
};

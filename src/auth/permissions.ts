import { StaffRole } from '@prisma/client';

export class ForbiddenError extends Error {
  readonly statusCode = 403;

  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export type Action =
  | 'MANAGE_COMPANY'
  | 'MANAGE_OUTLETS'
  | 'CREATE_ORDER'
  | 'VIEW_KITCHEN_QUEUE';

const ROLE_PERMISSIONS: Record<StaffRole, readonly Action[]> = {
  OWNER: ['MANAGE_COMPANY', 'MANAGE_OUTLETS', 'CREATE_ORDER', 'VIEW_KITCHEN_QUEUE'],
  MANAGER: ['MANAGE_OUTLETS', 'CREATE_ORDER', 'VIEW_KITCHEN_QUEUE'],
  CASHIER: ['CREATE_ORDER'],
  KITCHEN: ['VIEW_KITCHEN_QUEUE'],
};

export function assertCanPerform(role: StaffRole, action: Action): void {
  if (!ROLE_PERMISSIONS[role].includes(action)) {
    throw new ForbiddenError(`Role ${role} is not allowed to perform ${action}`);
  }
}

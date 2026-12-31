import { PrismaClient } from '@prisma/client';
import { NotFoundError } from '../errors/not-found.error';
import { Action, assertCanPerform } from '../auth/permissions';

const prisma = new PrismaClient();

export async function authorizeStaffAction(
  staffId: string,
  activeCompanyId: string,
  action: Action,
) {
  const staff = await prisma.staff.findFirst({
    where: { id: staffId, companyId: activeCompanyId },
  });

  if (!staff) {
    throw new NotFoundError('Staff member not found');
  }

  assertCanPerform(staff.role, action);

  return staff;
}

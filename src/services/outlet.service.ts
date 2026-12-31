import { PrismaClient } from '@prisma/client';
import { NotFoundError } from '../errors/not-found.error';

const prisma = new PrismaClient();

export async function getOutletById(outletId: string, activeCompanyId: string) {
  const outlet = await prisma.outlet.findFirst({
    where: {
      id: outletId,
      companyId: activeCompanyId,
    },
    include: {
      stations: true,
    },
  });

  if (!outlet) {
    throw new NotFoundError('Outlet not found');
  }

  return outlet;
}

import { PrismaClient } from '@prisma/client';
import { NotFoundError } from '../errors/not-found.error';

const prisma = new PrismaClient();

export async function getStationById(stationId: string, activeCompanyId: string) {
  const station = await prisma.station.findFirst({
    where: {
      id: stationId,
      outlet: { companyId: activeCompanyId },
    },
  });

  if (!station) {
    throw new NotFoundError('Station not found');
  }

  return station;
}

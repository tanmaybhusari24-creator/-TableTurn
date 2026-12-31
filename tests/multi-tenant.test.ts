import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient, StaffRole } from '@prisma/client';
import { getOutletById } from '../src/services/outlet.service';
import { assertCanPerform, ForbiddenError } from '../src/auth/permissions';
import { NotFoundError } from '../src/errors/not-found.error';

const prisma = new PrismaClient();

describe('Multi-tenant isolation and staff role permissions', () => {
  let companyAId: string;
  let companyBId: string;
  let outletAId: string;

  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    // Clean in dependency order before each test for deterministic isolation
    await prisma.station.deleteMany();
    await prisma.outlet.deleteMany();
    await prisma.staff.deleteMany();
    await prisma.company.deleteMany();

    const companyA = await prisma.company.create({
      data: {
        name: 'Company A',
        outlets: {
          create: {
            name: 'Company A Flagship',
            stations: {
              create: [{ name: 'Front Counter' }, { name: 'Grill' }],
            },
          },
        },
        staff: {
          create: [
            { email: 'owner-a@example.com', name: 'Owner A', role: StaffRole.OWNER },
            { email: 'manager-a@example.com', name: 'Manager A', role: StaffRole.MANAGER },
            { email: 'cashier-a@example.com', name: 'Cashier A', role: StaffRole.CASHIER },
            { email: 'kitchen-a@example.com', name: 'Kitchen A', role: StaffRole.KITCHEN },
          ],
        },
      },
      include: { outlets: true },
    });

    const companyB = await prisma.company.create({
      data: {
        name: 'Company B',
        outlets: {
          create: { name: 'Company B Downtown' },
        },
        staff: {
          create: [
            { email: 'manager-b@example.com', name: 'Manager B', role: StaffRole.MANAGER },
          ],
        },
      },
    });

    companyAId = companyA.id;
    companyBId = companyB.id;
    outletAId = companyA.outlets[0].id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Cross-company outlet isolation', () => {
    it('returns the outlet with its stations when queried by the owning company', async () => {
      const outlet = await getOutletById(outletAId, companyAId);

      expect(outlet.id).toBe(outletAId);
      expect(outlet.companyId).toBe(companyAId);
      expect(outlet.stations).toHaveLength(2);
    });

    it('throws NotFoundError (404) when another company requests the outlet ID', async () => {
      await expect(getOutletById(outletAId, companyBId)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError (404) for a non-existent outlet ID', async () => {
      await expect(getOutletById('non-existent-outlet-id', companyAId)).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe('Staff role permissions', () => {
    it('enforces allowed and forbidden actions for every stored StaffRole', async () => {
      const staffMembers = await prisma.staff.findMany({
        where: { companyId: companyAId },
      });

      const byRole = new Map(staffMembers.map((s) => [s.role, s]));

      // OWNER: all actions
      const owner = byRole.get(StaffRole.OWNER)!;
      expect(() => assertCanPerform(owner.role, 'MANAGE_COMPANY')).not.toThrow();
      expect(() => assertCanPerform(owner.role, 'MANAGE_OUTLETS')).not.toThrow();
      expect(() => assertCanPerform(owner.role, 'CREATE_ORDER')).not.toThrow();
      expect(() => assertCanPerform(owner.role, 'VIEW_KITCHEN_QUEUE')).not.toThrow();

      // MANAGER: outlets, orders, kitchen queue; not company management
      const manager = byRole.get(StaffRole.MANAGER)!;
      expect(() => assertCanPerform(manager.role, 'MANAGE_OUTLETS')).not.toThrow();
      expect(() => assertCanPerform(manager.role, 'CREATE_ORDER')).not.toThrow();
      expect(() => assertCanPerform(manager.role, 'VIEW_KITCHEN_QUEUE')).not.toThrow();
      expect(() => assertCanPerform(manager.role, 'MANAGE_COMPANY')).toThrow(ForbiddenError);

      // CASHIER: orders only
      const cashier = byRole.get(StaffRole.CASHIER)!;
      expect(() => assertCanPerform(cashier.role, 'CREATE_ORDER')).not.toThrow();
      expect(() => assertCanPerform(cashier.role, 'MANAGE_OUTLETS')).toThrow(ForbiddenError);
      expect(() => assertCanPerform(cashier.role, 'VIEW_KITCHEN_QUEUE')).toThrow(ForbiddenError);

      // KITCHEN: kitchen queue only
      const kitchen = byRole.get(StaffRole.KITCHEN)!;
      expect(() => assertCanPerform(kitchen.role, 'VIEW_KITCHEN_QUEUE')).not.toThrow();
      expect(() => assertCanPerform(kitchen.role, 'CREATE_ORDER')).toThrow(ForbiddenError);
      expect(() => assertCanPerform(kitchen.role, 'MANAGE_OUTLETS')).toThrow(ForbiddenError);
    });
  });
});

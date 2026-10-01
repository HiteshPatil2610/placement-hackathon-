import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { prisma } from '@/lib/prisma';
import { loadPackageDecisions } from '@/features/package-policy/queries/package-decisions';
import { lockPackagePolicy } from '@/features/package-policy/queries/package-decisions';
import { lockStudent } from '@/features/student-bans/domain/locks';
import { createWorld } from './fixtures';

describe('exact package eligibility against real PostgreSQL', () => {
  it('serializes admission behind an in-flight offer confirmation and reads the committed baseline', async () => {
    const world = await createWorld();
    const student = await world.student({ name: 'Package concurrency verification' });
    const placement = await world.placeManually(student.id);
    const drive = await world.openDrive();
    const original = await prisma.institutionSettings.findUniqueOrThrow({ where: { id: 'institution' },
      select: { placedStudentUpgradeEnabled: true, placedStudentPackageMultiplier: true } });
    await prisma.packageConfirmation.create({ data: { placementId: placement.id, amount: '5.00',
      sourceAmount: placement.packageOffered, sourceDisplay: placement.packageDisplay,
      basis: 'Annual INR CTC verified for concurrency test', confirmedById: world.admin.id } });
    await prisma.packageConfirmation.create({ data: { driveId: drive.id, amount: '8.00',
      sourceAmount: drive.packageOffered, sourceDisplay: drive.packageDisplay,
      basis: 'Annual INR CTC verified for concurrency test', confirmedById: world.admin.id } });
    await prisma.institutionSettings.update({ where: { id: 'institution' }, data: {
      placedStudentUpgradeEnabled: true, placedStudentPackageMultiplier: '1.50',
    } });
    let release = () => {};
    let held = () => {};
    let identified = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    const locked = new Promise<void>(resolve => { held = resolve; });
    const identity = new Promise<void>(resolve => { identified = resolve; });
    let readerPid = 0;
    let finished = false;
    let writer: Promise<unknown> | undefined;
    let reader: Promise<unknown> | undefined;
    try {
      expect((await loadPackageDecisions([student.id], [drive.id]))[0].code).toBe('PACKAGE_UPGRADE_ALLOWED');
      writer = prisma.$transaction(async tx => {
        await lockPackagePolicy(tx);
        await lockStudent(tx, student.id);
        await tx.packageConfirmation.create({ data: { placementId: placement.id, amount: '8.00',
          sourceAmount: placement.packageOffered, sourceDisplay: placement.packageDisplay,
          basis: 'Offer corrected: annual INR CTC', confirmedById: world.admin.id } });
        held();
        await gate;
      }, { timeout: 30_000 });
      await locked;
      reader = prisma.$transaction(async tx => {
        await lockPackagePolicy(tx);
        readerPid = (await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`)[0].pid;
        identified();
        await lockStudent(tx, student.id);
        const result = (await loadPackageDecisions([student.id], [drive.id], tx))[0];
        expect(result.baseline).toBe('8.00');
        expect(result.threshold).toBe('12.0000');
        expect(result.code).toBe('PACKAGE_NOT_ABOVE_THRESHOLD');
        finished = true;
      }, { timeout: 30_000 });
      await identity;
      let blockers = 0;
      for (let attempt = 0; attempt < 20 && !blockers && !finished; attempt++) {
        blockers = (await prisma.$queryRaw<{ count: number }[]>`SELECT cardinality(pg_blocking_pids(${readerPid}::integer)) AS count`)[0].count;
        if (!blockers) await new Promise(resolve => setTimeout(resolve, 50));
      }
      expect(blockers).toBeGreaterThan(0);
      expect(finished).toBe(false);
      release();
      await Promise.all([writer, reader]);
    } finally {
      release();
      await Promise.allSettled([writer, reader]);
      await prisma.institutionSettings.update({ where: { id: 'institution' }, data: original });
      // Immutable confirmations pin the fixture, so cleanup deactivates its
      // department; the rows remain only in this disposable branch.
      await world.cleanup();
    }
  });
  it('proves strict boundaries, confirmations, max baseline, revocation, unknowns and history protection', async () => {
    const rollback = new Error('rollback test fixtures');
    try {
      await prisma.$transaction(async tx => {
        const tag = randomUUID();
        const department = await tx.department.create({ data: { code: tag, name: 'Package policy verification' } });
        const actor = await tx.user.create({ data: { clerkId: tag, email: `${tag}@test.invalid`, role: 'SUPER_ADMIN' } });
        const student = await tx.student.create({ data: { departmentId: department.id, name: 'Package test', email: `student-${tag}@test.invalid`, isPending: false } });
        await tx.institutionSettings.update({ where: { id: 'institution' }, data: { placedStudentUpgradeEnabled: true, placedStudentPackageMultiplier: '1.50' } });
        const placement = await tx.studentPlacement.create({ data: { studentId: student.id, source: 'MANUAL',
          companyName: 'Baseline', roleName: 'Engineer', placedAt: new Date(), packageOffered: '5.00' } });
        const confirmPlacement = async (id: string, amount: string) => {
          const p = await tx.studentPlacement.findUniqueOrThrow({ where: { id } });
          return tx.packageConfirmation.create({ data: { placementId: id, amount, sourceAmount: p.packageOffered,
            sourceDisplay: p.packageDisplay, basis: 'Annual INR CTC verified', confirmedById: actor.id } });
        };
        const drives: { id: string }[] = [];
        for (const amount of ['7.49','7.50','7.51','8.00','12.01']) {
          const d = await tx.drive.create({ data: { companyName: 'Candidate', roleName: 'Engineer', packageOffered: amount,
            selectionRounds: '[]', nextStageDate: new Date(Date.now() + 86400000), applicationStartDate: new Date(), applicationDeadline: new Date(Date.now() + 3600000),
            departmentId: department.id, applyMethod: 'IN_APP', minCGPA: 0, maxActiveBacklogs: 5 } });
          await tx.packageConfirmation.create({ data: { driveId: d.id, amount, sourceAmount: d.packageOffered,
            sourceDisplay: d.packageDisplay, basis: 'Annual INR CTC verified', confirmedById: actor.id } });
          drives.push(d);
        }
        const decisions = () => loadPackageDecisions([student.id], drives.map(d => d.id), tx);
        expect((await decisions()).every(d => d.code === 'CURRENT_PACKAGE_UNCONFIRMED')).toBe(true);
        const confirmation = await confirmPlacement(placement.id, '5.00');
        const result = await decisions();
        expect(result.map(d => d.code)).toEqual(['PACKAGE_NOT_ABOVE_THRESHOLD','PACKAGE_NOT_ABOVE_THRESHOLD','PACKAGE_UPGRADE_ALLOWED','PACKAGE_UPGRADE_ALLOWED','PACKAGE_UPGRADE_ALLOWED']);
        await confirmPlacement(placement.id, '5.01');
        const precise = await decisions();
        expect(precise[0].threshold).toBe('7.5150');
        expect(precise[2].code).toBe('PACKAGE_NOT_ABOVE_THRESHOLD');
        await tx.drive.update({ where: { id: drives[2].id }, data: { packageOffered: '7.52' } });
        expect((await decisions())[2].code).toBe('DRIVE_PACKAGE_UNCONFIRMED');
        await tx.packageConfirmation.create({ data: { driveId: drives[2].id, amount: '7.52', sourceAmount: '7.52',
          basis: 'Annual INR CTC changed and confirmed', confirmedById: actor.id } });
        expect((await decisions())[2].code).toBe('PACKAGE_UPGRADE_ALLOWED');
        const high = await tx.studentPlacement.create({ data: { studentId: student.id, source: 'MANUAL', companyName: 'Higher offer', roleName: 'Engineer', placedAt: new Date(), packageOffered: '8' } });
        expect((await decisions())[4].code).toBe('CURRENT_PACKAGE_UNCONFIRMED');
        await confirmPlacement(high.id, '8');
        expect((await decisions())[3].code).toBe('PACKAGE_NOT_ABOVE_THRESHOLD');
        expect((await decisions())[4].code).toBe('PACKAGE_UPGRADE_ALLOWED');
        await tx.studentPlacement.update({ where: { id: high.id }, data: { revokedAt: new Date(), revokedById: actor.id, revokeReason: 'Test correction', revocationKind: 'RECORD_CORRECTION' } });
        expect((await decisions())[3].baseline).toBe('5.01');
        await tx.institutionSettings.update({ where: { id: 'institution' }, data: { placedStudentUpgradeEnabled: false } });
        expect((await decisions())[4].code).toBe('PLACED_UPGRADE_DISABLED');
        await tx.$executeRawUnsafe('SAVEPOINT history_guard');
        await expect(tx.packageConfirmation.update({ where: { id: confirmation.id }, data: { basis: 'rewrite' } })).rejects.toThrow();
        await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT history_guard');
        await tx.studentPlacement.update({ where: { id: placement.id }, data: { revokedAt: new Date(), revokedById: actor.id, revokeReason: 'Test correction', revocationKind: 'RECORD_CORRECTION' } });
        expect((await decisions()).every(d => d.code === 'UNPLACED')).toBe(true);
        throw rollback;
      }, { timeout: 60_000 });
    } catch(error) { if(error !== rollback) throw error; }
  }, 70_000);
});

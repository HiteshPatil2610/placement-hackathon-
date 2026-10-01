import { describe, it, expect } from 'vitest';
import { multiplierSchema, amountSchema } from '../schemas/policy';
import { packagePermission, packageReason, admittedSelection, type PackageDecision } from '../domain/package-policy';
import { evaluateEligibility, type EligibilitySubject } from '@/features/drives/domain/eligibility-evaluator';
import { FINAL_YEAR_PASSOUT, REQUIRED_MARKS } from '@/features/drives/__tests__/final-year-fixtures';

const decision: PackageDecision = { studentId: 's', driveId: 'd', placed: true, enabled: true,
  version: 2, multiplier: '1.50', baseline: '5.00', threshold: '7.5000', candidate: '8.00',
  placementIds: ['p'], code: 'PACKAGE_UPGRADE_ALLOWED' };
const subject: EligibilitySubject = { approved: true, placed: true, optedIn: true, entryType: 'REGULAR',
  expectedPassoutYear: FINAL_YEAR_PASSOUT, semestersWithMarks: REQUIRED_MARKS.map(mark => mark.semester), skills: [],
  academic: { currentCGPA: 8, activeBacklogs: 0, pastBacklogCount: 0, tenthPercentage: 80,
    twelfthPercentage: 80, diplomaPercentage: null, currentSemester: 7 } };

describe('placed-student qualification', () => {
  it('passes the shared evaluator only with an authoritative qualifying decision', () => {
    expect(evaluateEligibility(subject, [], { packageDecision: decision }).eligible).toBe(true);
    expect(evaluateEligibility(subject, []).blockedBy).toBe('PLACED');
    expect(evaluateEligibility(subject, [], { packageDecision: { ...decision, code: 'PACKAGE_NOT_ABOVE_THRESHOLD' } }).eligible).toBe(false);
  });
  it('still enforces opted-in, department, marks and academic rules', () => {
    expect(evaluateEligibility({ ...subject, optedIn: false }, [], { packageDecision: decision }).blockedBy).toBe('OPTED_OUT');
    expect(evaluateEligibility(subject, [], { packageDecision: decision, departmentEligible: false }).eligible).toBe(false);
    expect(evaluateEligibility({ ...subject, semestersWithMarks: [] }, [], { packageDecision: decision }).eligible).toBe(false);
    expect(evaluateEligibility(subject, [{ ruleType: 'CGPA', operator: 'GTE', numberValue: 9, listValue: [] }], { packageDecision: decision }).eligible).toBe(false);
  });
  it('unknown/disabled/below-threshold decisions never grant permission', () => {
    for (const code of ['PLACED_UPGRADE_DISABLED','CURRENT_PACKAGE_UNCONFIRMED','DRIVE_PACKAGE_UNCONFIRMED','PACKAGE_NOT_ABOVE_THRESHOLD'] as const)
      expect(packagePermission({ ...decision, code })).toBe(false);
    expect(packagePermission(undefined)).toBe(false);
    expect(packageReason({ ...decision, code: 'PACKAGE_NOT_ABOVE_THRESHOLD' })).toContain('Equal packages do not qualify');
  });
  it('grandfathers only proven admission evidence and continues academic checks', () => {
    expect(admittedSelection(null)).toBe(false);
    expect(admittedSelection({ origin: 'SUBMISSION', payload: 'bad json' })).toBe(false);
    expect(admittedSelection({ origin: 'SUBMISSION', payload: JSON.stringify({ origin: 'SUBMISSION', eligibility: { eligible: true } }) })).toBe(true);
    expect(evaluateEligibility({ ...subject, semestersWithMarks: [] }, [], { admittedApplication: true }).eligible).toBe(false);
  });
});
describe('exact policy input', () => {
  it.each(['1','1.50','2.99','10.00'])('accepts supported X %s', value => expect(multiplierSchema.safeParse(value).success).toBe(true));
  it.each(['','0','-1','0.99','10.01','1.501','NaN','Infinity','1e0'])('rejects invalid X %s', value => expect(multiplierSchema.safeParse(value).success).toBe(false));
  it.each(['0','0.00','-5','7.515','5 LPA','100000000'])('rejects invalid package %s', value => expect(amountSchema.safeParse(value).success).toBe(false));
});


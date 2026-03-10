/**
 * Pro-rated fee installment generation utility.
 * Generates installments from admission date to batch end date.
 */

import { differenceInMonths, addMonths, startOfMonth } from 'date-fns';

interface FeeStructure {
  id: string;
  billing_type: string;
  monthly_amount: number;
  total_amount: number;
  duration_months: number;
}

interface GenerateInstallmentsParams {
  studentId: string;
  feeStructureId: string;
  feeStructure: FeeStructure;
  admissionDate: Date;
  batchEndDate: Date | null;
  yearlyInstallmentCount?: number; // for yearly billing, how many installments to split into
}

export interface FeeInstallmentRow {
  student_id: string;
  fee_structure_id: string;
  installment_number: number;
  amount: number;
  due_date: string;
  status: string;
}

export function generateProRatedInstallments({
  studentId,
  feeStructureId,
  feeStructure,
  admissionDate,
  batchEndDate,
  yearlyInstallmentCount = 1,
}: GenerateInstallmentsParams): FeeInstallmentRow[] {
  const billingType = feeStructure.billing_type || 'yearly';
  const isMonthly = billingType === 'monthly' || billingType === 'monthly_per_subject';

  // Calculate remaining months from admission to batch end
  const endDate = batchEndDate || addMonths(admissionDate, feeStructure.duration_months || 12);
  let remainingMonths = differenceInMonths(endDate, startOfMonth(admissionDate));
  if (remainingMonths < 1) remainingMonths = 1;

  if (isMonthly) {
    // Monthly billing: one installment per remaining month
    const monthlyAmt = feeStructure.monthly_amount || 0;
    return Array.from({ length: remainingMonths }, (_, i) => {
      const dueDate = addMonths(startOfMonth(admissionDate), i);
      return {
        student_id: studentId,
        fee_structure_id: feeStructureId,
        installment_number: i + 1,
        amount: monthlyAmt,
        due_date: dueDate.toISOString().split('T')[0],
        status: 'pending',
      };
    });
  } else {
    // Yearly billing: pro-rate total amount based on remaining months vs full duration
    const fullDuration = feeStructure.duration_months || 12;
    const proRatedTotal = remainingMonths >= fullDuration
      ? feeStructure.total_amount
      : Math.round((feeStructure.total_amount / fullDuration) * remainingMonths);

    const count = Math.min(yearlyInstallmentCount, remainingMonths) || 1;
    const amountPerInstallment = Math.ceil(proRatedTotal / count);

    return Array.from({ length: count }, (_, i) => {
      const dueDate = addMonths(startOfMonth(admissionDate), i);
      // Last installment gets remainder to avoid rounding errors
      const amount = i === count - 1
        ? proRatedTotal - amountPerInstallment * (count - 1)
        : amountPerInstallment;
      return {
        student_id: studentId,
        fee_structure_id: feeStructureId,
        installment_number: i + 1,
        amount,
        due_date: dueDate.toISOString().split('T')[0],
        status: 'pending',
      };
    });
  }
}

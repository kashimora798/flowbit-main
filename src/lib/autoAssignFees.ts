/**
 * Auto-assign fee structure to a student when they join a batch.
 * Finds the best matching fee structure (batch-specific > course-level)
 * and generates pro-rated installments.
 */
import { supabase } from '@/integrations/supabase/client';
import { generateProRatedInstallments } from '@/lib/feeInstallmentUtils';

export async function autoAssignFeesToStudent(studentId: string, batchId: string) {
  // 1. Get batch details
  const { data: batch } = await supabase
    .from('batches')
    .select('id, course_id, end_date')
    .eq('id', batchId)
    .single();
  if (!batch) return { assigned: false, reason: 'Batch not found' };

  // 2. Check if student already has fee installments for this batch's fee structure
  const { data: existingInstallments } = await supabase
    .from('fee_installments')
    .select('id, fee_structure_id')
    .eq('student_id', studentId)
    .limit(1);

  if (existingInstallments && existingInstallments.length > 0) {
    return { assigned: false, reason: 'Student already has fee installments' };
  }

  // 3. Find best fee structure: batch-specific first, then course-level
  let feeStructure: any = null;

  const { data: batchFee } = await supabase
    .from('fee_structures')
    .select('*')
    .eq('batch_id', batchId)
    .eq('is_active', true)
    .limit(1);

  if (batchFee && batchFee.length > 0) {
    feeStructure = batchFee[0];
  } else if (batch.course_id) {
    const { data: courseFee } = await supabase
      .from('fee_structures')
      .select('*')
      .eq('course_id', batch.course_id)
      .is('batch_id', null)
      .eq('is_active', true)
      .limit(1);
    if (courseFee && courseFee.length > 0) {
      feeStructure = courseFee[0];
    }
  }

  if (!feeStructure) {
    return { assigned: false, reason: 'No fee structure found for this batch' };
  }

  // 4. Get student admission date
  const { data: student } = await supabase
    .from('students')
    .select('admission_date')
    .eq('id', studentId)
    .single();

  const admissionDate = student?.admission_date ? new Date(student.admission_date) : new Date();

  // 5. Generate pro-rated installments
  const installments = generateProRatedInstallments({
    studentId,
    feeStructureId: feeStructure.id,
    feeStructure,
    admissionDate,
    batchEndDate: batch.end_date ? new Date(batch.end_date) : null,
    yearlyInstallmentCount: 1,
  });

  if (installments.length > 0) {
    const { error } = await supabase.from('fee_installments').insert(installments);
    if (error) return { assigned: false, reason: error.message };
  }

  return { assigned: true, feeStructureName: feeStructure.name, installmentCount: installments.length };
}

/**
 * Remove existing fee installments (only unpaid ones) for a student
 * and reassign fees for a new batch (used during batch transfer).
 */
export async function reassignFeesOnTransfer(studentId: string, newBatchId: string) {
  // Delete only pending (unpaid) installments
  await supabase
    .from('fee_installments')
    .delete()
    .eq('student_id', studentId)
    .eq('status', 'pending')
    .eq('paid_amount', 0);

  // Auto-assign fees for new batch
  return autoAssignFeesToStudent(studentId, newBatchId);
}


CREATE POLICY "Finance can view fee structures" ON public.fee_structures FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can manage fee structures" ON public.fee_structures FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can update fee structures" ON public.fee_structures FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can delete fee structures" ON public.fee_structures FOR DELETE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Finance can view fee components" ON public.fee_components FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can manage fee components" ON public.fee_components FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can update fee components" ON public.fee_components FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can delete fee components" ON public.fee_components FOR DELETE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Finance can view fee installments" ON public.fee_installments FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can manage fee installments" ON public.fee_installments FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can update fee installments" ON public.fee_installments FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can delete fee installments" ON public.fee_installments FOR DELETE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Finance can view fee payments" ON public.fee_payments FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can manage fee payments" ON public.fee_payments FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can update fee payments" ON public.fee_payments FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can delete fee payments" ON public.fee_payments FOR DELETE TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Finance can view students" ON public.students FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can view batches" ON public.batches FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));
CREATE POLICY "Finance can view courses" ON public.courses FOR SELECT TO authenticated USING (has_role(auth.uid(), 'finance'::app_role));

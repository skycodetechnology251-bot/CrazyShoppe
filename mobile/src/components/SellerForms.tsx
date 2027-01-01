import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api, ApiError, type PickedFile } from '@/lib/api';
import { money } from '@/lib/format';
import { isFreePlan } from '@/lib/plans';
import type { Plan, SellerSetup, SellerStatus } from '@/lib/types';
import { colors, radius, space } from '@/theme';
import { Check, FilePick, Options, Section } from './FormBits';
import { Button, Field, Icon, T } from './ui';

type Files = Record<string, PickedFile | null>;
const sent = (s: SellerStatus | null | undefined, key: string) => !!s?.documents.find((d) => d.key === key)?.sent;
const errOf = (e: unknown) => (e instanceof ApiError ? e : null);

/** Step 2 and Verification: GST (with "Verify GSTIN"), or PAN + Aadhaar, with the documents. */
export function KycForm({ status, setup, error, onSubmit, loading, submitTitle }: { status: SellerStatus | null; setup: SellerSetup | undefined; error: unknown; onSubmit: (v: Record<string, unknown>) => void; loading?: boolean; submitTitle: string }) {
  const err = errOf(error);
  const [f, setF] = useState({
    kyc_type: (status?.kyc_type ?? 'gst') as 'gst' | 'pan',
    gstin: status?.gstin ?? '',
    business_type: status?.business_type && status.kyc_type === 'gst' ? status.business_type : '',
    legal_name: status?.kyc_type === 'gst' ? status?.legal_name ?? '' : '',
    trade_name: '',
    business_address: status?.business_address ?? '',
    pan_number: '',
    pan_name: status?.pan_name ?? '',
    aadhaar_number: '',
    confirm: false,
  });
  const [files, setFiles] = useState<Files>({});
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const file = (k: string) => (v: PickedFile | null) => setFiles({ ...files, [k]: v });
  const [gst, setGst] = useState<{ ok: boolean; text: string } | null>(null);
  const lookup = useMutation({
    mutationFn: () => api.gstLookup(f.gstin.trim().toUpperCase()),
    onSuccess: (r) => {
      setGst({ ok: r.ok, text: r.verified ? `Verified: ${r.legal_name ?? ''}${r.status ? ` (${r.status})` : ''}` : r.message });
      setF((x) => ({ ...x, legal_name: r.legal_name ?? x.legal_name, trade_name: r.trade_name ?? x.trade_name, business_address: r.address ?? x.business_address }));
    },
    onError: (e) => setGst({ ok: false, text: e instanceof Error ? e.message : 'Could not check the GSTIN.' }),
  });

  const values = () => {
    const base = { kyc_type: f.kyc_type, business_address: f.business_address.trim(), confirm: f.confirm };
    return f.kyc_type === 'gst'
      ? { ...base, gstin: f.gstin.trim().toUpperCase(), business_type: f.business_type, legal_name: f.legal_name.trim(), trade_name: f.trade_name.trim(), gst_certificate: files.gst_certificate }
      : { ...base, pan_number: f.pan_number.trim().toUpperCase(), pan_name: f.pan_name.trim(), aadhaar_number: f.aadhaar_number.replace(/\D+/g, '') || undefined, pan_card: files.pan_card, aadhaar_front: files.aadhaar_front, aadhaar_back: files.aadhaar_back };
  };

  return (
    <View style={{ gap: space.md }}>
      <Options
        label="Does your business have GST?"
        value={f.kyc_type}
        onChange={(v) => setF({ ...f, kyc_type: v })}
        options={[{ value: 'gst', label: 'Yes, I have GST' }, { value: 'pan', label: "No GST: PAN + Aadhaar" }]}
      />
      {f.kyc_type === 'gst' ? (
        <>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Field label="GSTIN (15 characters)" value={f.gstin} onChangeText={(v) => setF({ ...f, gstin: v.toUpperCase().replace(/\s+/g, '') })} autoCapitalize="characters" maxLength={15} placeholder="29ABCDE1234F1Z5" error={err?.field('gstin')} />
            </View>
            <Button title="Verify" small kind="outline" style={{ marginTop: 20, minHeight: 46 }} loading={lookup.isPending} disabled={f.gstin.length !== 15} onPress={() => lookup.mutate()} />
          </View>
          {gst ? <T v="bodySm" color={gst.ok ? colors.success : colors.error}>{gst.text}</T> : null}
          <Options label="Business type" value={f.business_type} onChange={set('business_type')} options={(setup?.business_types ?? []).map((b) => ({ value: b, label: b }))} error={err?.field('business_type')} />
          <Field label="Legal name (as on the GST certificate)" value={f.legal_name} onChangeText={set('legal_name')} error={err?.field('legal_name')} />
          <Field label="Trade name (optional)" value={f.trade_name} onChangeText={set('trade_name')} />
          <Field label="Principal place of business" value={f.business_address} onChangeText={set('business_address')} multiline error={err?.field('business_address')} />
          <FilePick label="GST certificate (Form GST REG-06)" value={files.gst_certificate} onChange={file('gst_certificate')} existing={sent(status, 'gst_certificate')} error={err?.field('gst_certificate')} />
          <T v="bodySm" color={colors.onSurfaceVariant}>Your shop name and invoices use the trade name (or legal name) from your GST registration.</T>
        </>
      ) : (
        <>
          <Field label="PAN number" value={f.pan_number} onChangeText={(v) => setF({ ...f, pan_number: v.toUpperCase().replace(/\s+/g, '') })} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" error={err?.field('pan_number')} />
          <Field label="Name exactly as on your PAN card" value={f.pan_name} onChangeText={set('pan_name')} error={err?.field('pan_name')} />
          <Field label={status?.documents && sent(status, 'aadhaar_front') ? 'Aadhaar number (leave empty to keep)' : 'Aadhaar number (12 digits)'} value={f.aadhaar_number} onChangeText={(v) => setF({ ...f, aadhaar_number: v.replace(/[^\d ]+/g, '') })} keyboardType="number-pad" maxLength={14} error={err?.field('aadhaar_number')} />
          <Field label="Shop or home address" value={f.business_address} onChangeText={set('business_address')} multiline error={err?.field('business_address')} />
          <FilePick label="PAN card photo" value={files.pan_card} onChange={file('pan_card')} existing={sent(status, 'pan_card')} error={err?.field('pan_card')} />
          <FilePick label="Aadhaar card (front)" value={files.aadhaar_front} onChange={file('aadhaar_front')} existing={sent(status, 'aadhaar_front')} error={err?.field('aadhaar_front')} />
          <FilePick label="Aadhaar card (back, optional)" value={files.aadhaar_back} onChange={file('aadhaar_back')} existing={sent(status, 'aadhaar_back')} error={err?.field('aadhaar_back')} />
          <T v="bodySm" color={colors.onSurfaceVariant}>Only the last 4 digits of your Aadhaar are stored. Your shop shows the name on your PAN card.</T>
        </>
      )}
      <Check value={f.confirm} onChange={(v) => setF({ ...f, confirm: v })} error={err?.field('confirm')}>These details and documents are mine and correct.</Check>
      <Button title={submitTitle} icon="verified_user" loading={loading} disabled={!f.confirm} onPress={() => onSubmit(values())} />
    </View>
  );
}

/** Bank account + passbook + Aadhaar/PAN card photos. Used by sign-up step 3 and Earnings → Bank account. */
export function useBankForm(status: SellerStatus | null) {
  const [f, setF] = useState({ bank_name: status?.bank.bank_name ?? '', account_holder: status?.bank.account_holder ?? '', account_number: '', account_number_confirmation: '', routing_number: status?.bank.ifsc ?? '' });
  const [files, setFiles] = useState<Files>({});
  const values = () => ({ ...f, routing_number: f.routing_number.toUpperCase(), ...files });
  return { f, setF, files, setFiles, values };
}

export function BankFields({ form, status, error }: { form: ReturnType<typeof useBankForm>; status: SellerStatus | null; error: unknown }) {
  const err = errOf(error);
  const { f, setF, files, setFiles } = form;
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const file = (k: string) => (v: PickedFile | null) => setFiles({ ...files, [k]: v });
  return (
    <View style={{ gap: space.md }}>
      <Field label="Bank name" value={f.bank_name} onChangeText={set('bank_name')} placeholder="State Bank of India" error={err?.field('bank_name')} />
      <Field label="Account holder name" value={f.account_holder} onChangeText={set('account_holder')} editable={!status?.bank.holder_locked} error={err?.field('account_holder')} />
      <Field label={status?.bank.account_last4 ? `Account number (ends ${status.bank.account_last4}; leave empty to keep)` : 'Account number'} value={f.account_number} onChangeText={(v) => set('account_number')(v.replace(/\D+/g, ''))} keyboardType="number-pad" maxLength={18} secureTextEntry error={err?.field('account_number')} />
      {f.account_number ? <Field label="Account number again" value={f.account_number_confirmation} onChangeText={(v) => set('account_number_confirmation')(v.replace(/\D+/g, ''))} keyboardType="number-pad" maxLength={18} /> : null}
      <Field label="IFSC code" value={f.routing_number} onChangeText={(v) => set('routing_number')(v.toUpperCase().replace(/\s+/g, ''))} autoCapitalize="characters" maxLength={11} placeholder="SBIN0001234" error={err?.field('routing_number')} />
      <FilePick label="Bank passbook (front page)" value={files.passbook_front} onChange={file('passbook_front')} existing={sent(status, 'passbook_front')} error={err?.field('passbook_front')} />
      <FilePick label="Bank passbook (back page)" value={files.passbook_back} onChange={file('passbook_back')} existing={sent(status, 'passbook_back')} error={err?.field('passbook_back')} />
      <T v="titleSm">Identity cards for payouts</T>
      <FilePick label="Aadhaar card (front)" value={files.aadhaar_front} onChange={file('aadhaar_front')} existing={sent(status, 'aadhaar_front')} error={err?.field('aadhaar_front')} />
      <FilePick label="Aadhaar card (back)" value={files.aadhaar_back} onChange={file('aadhaar_back')} existing={sent(status, 'aadhaar_back')} error={err?.field('aadhaar_back')} />
      <FilePick label="PAN card (front)" value={files.pan_card} onChange={file('pan_card')} existing={sent(status, 'pan_card')} error={err?.field('pan_card')} />
      <FilePick label="PAN card (back)" value={files.pan_card_back} onChange={file('pan_card_back')} existing={sent(status, 'pan_card_back')} error={err?.field('pan_card_back')} />
    </View>
  );
}

/** Paid plans: the prices for longer periods. Only websites before 1.39.0 still sell a quarter. */
export function planPrices(p: Plan): string | null {
  if (isFreePlan(p)) return null;
  return [
    p.price_quarterly ? `${money(p.price_quarterly)} a quarter` : null,
    p.price_yearly > 0 ? `${money(p.price_yearly)} a year` : null,
    p.price_two_years ? `${money(p.price_two_years)} for 2 years` : null,
  ].filter(Boolean).join(' · ') || null;
}

export function PlanPicker({ plans, value, onChange, error }: { plans: Plan[]; value: number | null; onChange: (id: number) => void; error?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={{ gap: space.sm }}>
      {plans.map((p) => {
        const on = p.id === value;
        const all = open === p.id;
        const free = isFreePlan(p);
        const more = planPrices(p);
        return (
          <Pressable key={p.id} onPress={() => onChange(p.id)} style={[st.plan, on && st.planOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={on ? 'radio_button_checked' : 'radio_button_unchecked'} color={on ? colors.primary : colors.outline} />
              <T v="titleMd" style={{ flex: 1 }}>{p.name}</T>
              {p.is_popular ? <View style={st.popular}><T v="labelSm" color={colors.onGold}>Popular</T></View> : null}
              <T v="titleMd" color={colors.primary}>{free ? 'Free' : p.price_monthly > 0 ? `${money(p.price_monthly)}/mo` : 'Paid'}</T>
            </View>
            {p.tagline ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.tagline}</T> : null}
            {more ? <T v="bodySm" color={colors.onSurfaceVariant}>{more}</T> : null}
            <T v="labelMd" color={colors.success}>No commission: you keep the full price of every sale</T>
            {(all ? p.features : p.features.slice(0, 4)).map((x) => (
              <View key={x} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="check" size={14} color={colors.success} /><T v="bodySm" style={{ flex: 1 }}>{x}</T></View>
            ))}
            {p.features.length > 4 ? (
              <Pressable onPress={() => setOpen(all ? null : p.id)} hitSlop={8} accessibilityRole="button">
                <T v="labelMd" color={colors.primary}>{all ? 'Show less' : `See all ${p.features.length} features`}</T>
              </Pressable>
            ) : null}
          </Pressable>
        );
      })}
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
    </View>
  );
}

export function StatusBanner({ seller }: { seller: SellerStatus }) {
  if (seller.approved) return null; // the bank reminder has its own card
  const tone = seller.status === 'rejected' || seller.status === 'suspended' ? 'bad' : 'warn';
  const text = seller.status === 'pending'
    ? 'Your shop is being reviewed by the CrazyShoppe team. You can add products now; they go live once your shop is approved.'
    : seller.status === 'rejected'
      ? `Changes needed before your shop can go live.${seller.kyc_note ? ` ${seller.kyc_note}` : ''} Update your verification details.`
      : seller.status === 'suspended'
        ? 'Your shop is suspended. Contact marketplace support.'
        : 'Add your bank account and ID cards so the marketplace can pay you.';
  return (
    <Section title={seller.status === 'pending' ? 'Shop in review' : seller.status === 'rejected' ? 'Action needed' : 'Shop suspended'} icon={tone === 'bad' ? 'error' : 'hourglass_top'}>
      <T v="bodyMd" color={tone === 'bad' ? colors.error : colors.onSurfaceVariant}>{text}</T>
    </Section>
  );
}

const st = StyleSheet.create({
  plan: { borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, padding: space.md, gap: 4, backgroundColor: colors.surface },
  planOn: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.surfaceLow },
  popular: { backgroundColor: colors.gold, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 2 },
});

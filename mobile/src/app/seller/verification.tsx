import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { FormError, Section } from '@/components/FormBits';
import { SellerGate, StatusPill } from '@/components/SellerBits';
import { KycForm } from '@/components/SellerForms';
import { BackBar } from '@/components/TopBar';
import { ErrorState, Icon, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, space } from '@/theme';

export default function SellerVerification() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['seller-status'], queryFn: api.sellerStatus });
  const setup = useQuery({ queryKey: ['seller-setup'], queryFn: api.sellerSetup, staleTime: 5 * 60_000 });
  const m = useMutation({
    mutationFn: (v: Record<string, unknown>) => api.sellerVerification(v),
    onSuccess: (r) => {
      qc.setQueryData(['seller-status'], { seller: r.seller });
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      Alert.alert('Sent for review', r.message);
    },
  });
  const s = q.data?.seller;
  return (
    <SellerGate>
      <View style={{ flex: 1 }}>
        <BackBar title="Verification" />
        {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : s ? (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
              <Section title={s.name} icon="verified_user">
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <StatusPill status={s.status} label={s.approved ? 'Approved' : s.status === 'pending' ? 'In review' : undefined} />
                  {s.kyc_label ? <T v="bodySm" color={colors.onSurfaceVariant}>{s.kyc_label}</T> : null}
                </View>
                {s.legal_name ? <T v="bodyMd">Legal name: {s.legal_name}</T> : null}
                {s.gstin ? <T v="bodyMd">GSTIN: {s.gstin}</T> : null}
                {s.business_address ? <T v="bodyMd" color={colors.onSurfaceVariant}>{s.business_address}</T> : null}
                {s.documents.filter((d) => d.sent).map((d) => (
                  <View key={d.key} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="task" size={16} color={colors.success} /><T v="bodySm">{d.label}</T></View>
                ))}
                {s.kyc_note ? <T v="bodyMd" color={colors.error}>Marketplace note: {s.kyc_note}</T> : null}
              </Section>
              {s.kyc_editable ? (
                <Section title={s.status === 'rejected' ? 'Fix and send again' : 'Update your details'} icon="edit">
                  <KycForm status={s} setup={setup.data} error={m.error} loading={m.isPending} submitTitle="Send for review" onSubmit={(v) => m.mutate(v)} />
                  <FormError error={m.error} shown={['kyc_type', 'gstin', 'business_type', 'legal_name', 'business_address', 'gst_certificate', 'pan_number', 'pan_name', 'aadhaar_number', 'pan_card', 'aadhaar_front', 'aadhaar_back', 'confirm']} />
                </Section>
              ) : (
                <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>
                  {s.status === 'pending' ? 'Your details are with the marketplace team. If they need changes, we will ask you here.' : 'To change verified details, contact marketplace support.'}
                </T>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        ) : null}
      </View>
    </SellerGate>
  );
}

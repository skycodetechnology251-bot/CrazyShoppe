import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { FormError, Section } from '@/components/FormBits';
import { SellerGate } from '@/components/SellerBits';
import { BankFields, useBankForm } from '@/components/SellerForms';
import { BackBar } from '@/components/TopBar';
import { Button, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import type { SellerStatus } from '@/lib/types';
import { colors, space } from '@/theme';

export default function SellerBank() {
  const q = useQuery({ queryKey: ['seller-status'], queryFn: api.sellerStatus });
  return (
    <SellerGate>
      <View style={{ flex: 1 }}>
        <BackBar title="Bank account" />
        {q.isPending ? <Loading /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <BankForm seller={q.data.seller} />}
      </View>
    </SellerGate>
  );
}

function BankForm({ seller }: { seller: SellerStatus }) {
  const router = useRouter();
  const qc = useQueryClient();
  const form = useBankForm(seller);
  const m = useMutation({
    mutationFn: () => api.sellerBank(form.values()),
    onSuccess: (r) => {
      qc.setQueryData(['seller-status'], { seller: r.seller });
      qc.invalidateQueries({ queryKey: ['seller-earnings'] });
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] });
      Alert.alert('Saved', r.message);
      router.back();
    },
  });
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.page, gap: space.md, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Section title="Where we pay you" icon="account_balance" sub="The account holder name must match your GST registration or PAN card. A new account number needs photos of its passbook.">
          {!seller.bank.complete && seller.bank.missing.length ? (
            <T v="bodySm" color={colors.warning}>Still needed: {seller.bank.missing.map((m) => ({ bank: 'bank account details', passbook: 'passbook photos', kyc: 'Aadhaar and PAN card photos' })[m]).join(', ')}.</T>
          ) : null}
          <BankFields form={form} status={seller} error={m.error} />
        </Section>
        <FormError error={m.error} shown={['bank_name', 'account_holder', 'account_number', 'routing_number', 'passbook_front', 'passbook_back', 'aadhaar_front', 'aadhaar_back', 'pan_card', 'pan_card_back']} />
        <Button title="Save bank details" icon="save" loading={m.isPending} onPress={() => m.mutate()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

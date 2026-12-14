import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { SiteAddressForm } from '@/components/SiteAddress';
import { BackBar } from '@/components/TopBar';
import { useAuth } from '@/store/auth';

/** Account → Website address: point the app at a different CrazyShoppe website. */
export default function Site() {
  const router = useRouter();
  const qc = useQueryClient();
  return (
    <View style={{ flex: 1 }}>
      <BackBar title="Website address" />
      <SiteAddressForm
        onSaved={async () => {
          await useAuth.getState().signOut().catch(() => {});
          qc.clear();
          router.replace('/');
        }}
      />
    </View>
  );
}

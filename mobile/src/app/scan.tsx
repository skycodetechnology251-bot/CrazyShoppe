import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { BackBar, HeaderIcon } from '@/components/TopBar';
import { Button, Empty, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { readQrLink } from '@/lib/codes';
import { useScanned } from '@/store/scanned';
import { colors, radius, space } from '@/theme';

const ALL: BarcodeType[] = ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'];

/**
 * Camera scanner. ?field=… puts the code in a field on the screen below, ?seller=1 opens the seller's own product,
 * and without either it opens the product of a scanned QR code in its maker's shop.
 */
export default function Scan() {
  const { field, seller } = useLocalSearchParams<{ field?: string; seller?: string }>();
  const router = useRouter();
  const [permission, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // The camera reports the same code many times a second.
  const last = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const done = useRef(false);

  const stop = (code: string, message: string) => {
    last.current = { code, at: Date.now() };
    setNote(message);
  };

  const onCode = async (raw: string, type: string) => {
    const code = raw.trim();
    if (!code || done.current || (code === last.current.code && Date.now() - last.current.at < 3000)) return;
    last.current = { code, at: Date.now() };
    const link = readQrLink(code);
    if (field) {
      if (type === 'qr' || !/^[A-Za-z0-9][A-Za-z0-9 ._/+-]{0,39}$/.test(code)) return stop(code, 'Scan the barcode on the pack, not a QR code.');
      done.current = true;
      useScanned.getState().put(field, code);
      return router.back();
    }
    if (!seller && !link) return stop(code, type === 'qr' ? 'This QR code is not from CrazyShoppe.' : 'Scan the QR code on the label, not the barcode.');
    done.current = true;
    setBusy(true);
    setNote(null);
    try {
      if (seller) {
        const r = await api.sellerFindCode(code);
        router.replace({ pathname: '/seller/products/[id]', params: { id: String(r.product.id) } });
      } else {
        const r = await api.openQr(link!.code);
        if (r.product) router.replace({ pathname: '/product/[slug]', params: { slug: r.product, ...(r.variant_id ? { v: String(r.variant_id) } : {}) } });
        else router.replace({ pathname: '/store/[slug]', params: { slug: r.store } });
      }
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      done.current = false;
      const gone = e instanceof ApiError && e.status === 404;
      stop(code, gone ? (seller ? 'No product in your shop has this code.' : 'This product is no longer on sale.') : e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <BackBar title={field ? 'Scan the barcode' : seller ? 'Find my product' : 'Scan a product'} right={permission?.granted ? <HeaderIcon icon={torch ? 'flash_on' : 'flash_off'} label={torch ? 'Turn the light off' : 'Turn the light on'} onPress={() => setTorch(!torch)} /> : undefined} />
      {!permission ? <Loading /> : !permission.granted ? (
        <Empty
          icon="photo_camera"
          title="Camera access is needed"
          body="CrazyShoppe uses the camera to read barcodes and QR codes."
          action={permission.canAskAgain ? 'Allow camera' : 'Open phone settings'}
          onAction={() => (permission.canAskAgain ? ask() : Linking.openSettings())}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: field ? ALL.filter((t) => t !== 'qr') : ALL }} onBarcodeScanned={(r) => onCode(r.data, r.type)} />
          <View style={st.overlay} pointerEvents="box-none">
            <View style={st.frame} />
            <View style={st.note}>
              <T v="bodyMd" style={{ textAlign: 'center' }}>{busy ? 'Looking it up…' : note ?? (field ? 'Hold the barcode inside the frame.' : seller ? 'Hold a barcode or QR code inside the frame.' : 'Hold the QR code on the label inside the frame.')}</T>
              {note && !field ? <Button small kind="ghost" title="Scan again" onPress={() => { last.current = { code: '', at: 0 }; setNote(null); }} /> : null}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: space.page, gap: space.lg },
  frame: { width: '86%', maxWidth: 320, aspectRatio: 1.25, borderWidth: 3, borderColor: colors.gold, borderRadius: radius.lg },
  note: { backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10, maxWidth: 340, gap: 4, alignItems: 'center' },
});

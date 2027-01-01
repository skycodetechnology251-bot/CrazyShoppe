import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useState } from 'react';
import { Alert, PixelRatio, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { barcodeBits, LABEL_SIZES, labelHtml, QR_QUIET, qrRows, runs } from '@/lib/codes';
import { money } from '@/lib/format';
import type { SellerProductDetail } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, radius } from '@/theme';
import { Section } from './FormBits';
import { Sheet } from './Sheet';
import { Button, Chip, Field, Icon, T } from './ui';

/** Whole screen dots, so every bar and square has the same size. */
const dots = (size: number) => Math.max(1, Math.floor(size * PixelRatio.get())) / PixelRatio.get();

export function QrCode({ text, size }: { text: string; size: number }) {
  const rows = useMemo(() => qrRows(text), [text]);
  const m = dots(size / (rows.length + QR_QUIET * 2));
  return (
    <View style={{ backgroundColor: '#fff', padding: QR_QUIET * m, alignSelf: 'center' }} accessibilityRole="image" accessibilityLabel="QR code">
      {rows.map((row, i) => (
        <View key={i} style={{ width: rows.length * m, height: m }}>
          {runs(row).map(([x, n]) => <View key={x} style={{ position: 'absolute', left: x * m, width: n * m, height: m, backgroundColor: '#000' }} />)}
        </View>
      ))}
    </View>
  );
}

export function Barcode({ code, width, height }: { code: string; width: number; height: number }) {
  const bars = useMemo(() => barcodeBits(code), [code]);
  if (!bars) return null;
  const m = dots(width / (bars.bits.length + bars.quiet * 2));
  return (
    <View style={{ backgroundColor: '#fff', paddingHorizontal: bars.quiet * m, alignSelf: 'center' }} accessibilityRole="image" accessibilityLabel={`Barcode ${code}`}>
      <View style={{ width: bars.bits.length * m, height }}>
        {runs(bars.bits).map(([x, n]) => <View key={x} style={{ position: 'absolute', left: x * m, width: n * m, height, backgroundColor: '#000' }} />)}
      </View>
    </View>
  );
}

/** Opens the camera to fill a field (see store/scanned). */
export function ScanField({ field, label, value, onChange, error }: { field: string; label: string; value: string; onChange: (v: string) => void; error?: string }) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
      <View style={{ flex: 1 }}><Field label={label} value={value} onChangeText={onChange} autoCapitalize="characters" autoCorrect={false} maxLength={40} error={error} /></View>
      <Pressable style={st.scan} onPress={() => router.push({ pathname: '/scan', params: { field } })} accessibilityRole="button" accessibilityLabel={`Scan ${label.toLowerCase()}`}>
        <Icon name="qr_code_scanner" color={colors.primary} />
      </Pressable>
    </View>
  );
}

interface CodeRow { key: string; option: string | null; barcode: string | null; link: string; price: number }

/** The barcode and QR code of a saved product and of each size/colour: look, print a label, share the link. */
export function ProductCodes({ product }: { product: SellerProductDetail }) {
  const [open, setOpen] = useState<CodeRow | null>(null);
  if (!product.qr_url) return null; // websites before 1.38.0
  const rows: CodeRow[] = [
    { key: 'p', option: null, barcode: product.barcode ?? null, link: product.qr_url, price: product.price },
    ...product.variants.filter((v) => v.qr_url).map((v) => ({
      key: `v${v.id}`, option: [v.size, v.color].filter(Boolean).join(' / '), barcode: v.barcode ?? null, link: v.qr_url!, price: v.price ?? product.price,
    })),
  ];
  return (
    <Section title="Barcode & QR code" icon="qr_code_2" sub="Shoppers who scan the QR code see this product in your shop. The barcode is for your counter.">
      {rows.map((r) => (
        <Pressable key={r.key} style={st.row} onPress={() => setOpen(r)} accessibilityRole="button" accessibilityLabel={`Codes for ${r.option ?? 'the whole product'}`}>
          <QrCode text={r.link} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="titleSm" numberOfLines={1}>{r.option ?? (rows.length > 1 ? 'Whole product' : product.name)}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{r.barcode}</T>
          </View>
          <Icon name="chevron_right" color={colors.outline} />
        </Pressable>
      ))}
      <CodeSheet row={open} product={product} onClose={() => setOpen(null)} />
    </Section>
  );
}

const SIZE_KEY = 'cs_label_size';

function CodeSheet({ row, product, onClose }: { row: CodeRow | null; product: SellerProductDetail; onClose: () => void }) {
  const shop = useAuth((s) => s.user?.seller?.name) ?? '';
  const [size, setSize] = useState(0);
  const [busy, setBusy] = useState<'print' | 'send' | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(SIZE_KEY).then((v) => setSize(Math.min(LABEL_SIZES.length - 1, Math.max(0, Number(v) || 0)))).catch(() => {});
  }, []);
  if (!row) return null;
  const pick = (i: number) => {
    setSize(i);
    AsyncStorage.setItem(SIZE_KEY, String(i)).catch(() => {});
  };
  const run = async (what: 'print' | 'send') => {
    const [w, h] = LABEL_SIZES[size];
    setBusy(what);
    try {
      const html = labelHtml({ shop, name: product.name, option: row.option, price: money(row.price), barcode: row.barcode, link: row.link }, w, h);
      // A PDF of exactly the label's size: the print screen then doesn't put it on an A4 page.
      const { uri } = await Print.printToFileAsync({ html, width: Math.round((w * 72) / 25.4), height: Math.round((h * 72) / 25.4), margins: { top: 0, right: 0, bottom: 0, left: 0 } });
      if (what === 'print') await Print.printAsync({ uri });
      else await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Send the label' });
    } catch (e) {
      // Closing the print screen is not a fault.
      if (!/cancel|did not complete/i.test(String((e as Error)?.message))) Alert.alert('The label could not be made', 'Try again, or print it on the website under Barcode & QR labels.');
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet visible onClose={onClose} title={row.option ?? 'Barcode & QR code'}>
      <View style={st.codes}>
        <QrCode text={row.link} size={210} />
        {row.barcode ? <Barcode code={row.barcode} width={290} height={70} /> : null}
        {row.barcode ? <T v="titleSm" color="#000" selectable style={{ textAlign: 'center' }}>{row.barcode}</T> : null}
      </View>
      <Button title="Share product link" kind="outline" icon="share" onPress={() => Share.share({ message: `${product.name}: ${row.link}` }).catch(() => {})} />
      {Platform.OS !== 'web' ? (
        <>
          <View style={{ gap: 6 }}>
            <T v="labelMd" color={colors.onSurfaceVariant}>Label size (mm)</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LABEL_SIZES.map(([w, h], i) => <Chip key={i} label={`${w} × ${h}`} active={i === size} onPress={() => pick(i)} />)}</View>
          </View>
          <Button title="Print label" icon="print" loading={busy === 'print'} disabled={!!busy} onPress={() => run('print')} />
          <Button title="Send label as PDF" kind="ghost" icon="picture_as_pdf" loading={busy === 'send'} disabled={!!busy} onPress={() => run('send')} />
          <T v="bodySm" color={colors.onSurfaceVariant}>Print works with printers added to this phone. For USB and Bluetooth label printers, or many labels at once, use Barcode & QR labels on the website.</T>
        </>
      ) : null}
    </Sheet>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, padding: 8 },
  scan: { width: 46, height: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  codes: { backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, paddingVertical: 12, gap: 8 },
});

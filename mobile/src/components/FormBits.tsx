import { useMutation } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { api, ApiError, type PickedFile } from '@/lib/api';
import { colors, radius, space } from '@/theme';
import { Field, Icon, T } from './ui';

/** "Send code" button with a cooldown, and the message the server sent back. */
export function useOtp(channel: 'email' | 'sms') {
  const [wait, setWait] = useState(0);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const m = useMutation({
    mutationFn: (target: string) => api.sendOtp(channel, target),
    onSuccess: (r) => {
      setNote({ ok: r.ok, text: r.message });
      setWait(r.retry_after || 0);
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? e.message : 'Could not send the code.';
      setNote({ ok: false, text: msg });
      const retry = Number((msg.match(/wait (\d+) seconds/) || [])[1] || 0);
      if (retry) setWait(retry);
    },
  });
  return { send: m.mutate, sending: m.isPending, wait, note };
}

export function CodeRow({ label, value, onChange, onSend, sending, wait, disabled, note, error }: {
  label: string; value: string; onChange: (v: string) => void; onSend: () => void; sending: boolean; wait: number; disabled: boolean;
  note: { ok: boolean; text: string } | null; error?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={st.codeRow}>
        <View style={{ flex: 1 }}>
          <Field label={label} value={value} onChangeText={(v) => onChange(v.replace(/\D+/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} placeholder="6-digit code" />
        </View>
        <Pressable onPress={onSend} disabled={disabled || sending || wait > 0} style={[st.send, (disabled || sending || wait > 0) && { opacity: 0.5 }]} accessibilityRole="button">
          <T v="labelMd" color={colors.onPrimary}>{sending ? 'Sending…' : wait > 0 ? `Resend in ${wait}s` : 'Send code'}</T>
        </Pressable>
      </View>
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
      {note ? <T v="bodySm" color={note.ok ? colors.success : colors.error}>{note.text}</T> : null}
    </View>
  );
}

/** Photo (camera or gallery) or PDF picker for documents and product images. */
export function FilePick({ label, value, onChange, error, hint, pdf = true, existing, square }: {
  label: string; value: PickedFile | null | undefined; onChange: (f: PickedFile | null) => void; error?: string; hint?: string; pdf?: boolean;
  /** Already on the server: shown as "sent" until a new file is picked. */
  existing?: string | boolean | null; square?: boolean;
}) {
  const fromImage = (a: ImagePicker.ImagePickerAsset): PickedFile => ({
    uri: a.uri,
    name: a.fileName || `photo-${Date.now()}.${(a.mimeType || 'image/jpeg').split('/')[1] || 'jpg'}`,
    mimeType: a.mimeType || 'image/jpeg',
    size: a.fileSize ?? null,
  });
  const gallery = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: !!square, aspect: square ? [1, 1] : undefined });
    if (!r.canceled && r.assets[0]) onChange(fromImage(r.assets[0]));
  };
  const camera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Camera access is off', 'Allow camera access for CrazyShoppe in your phone settings, or choose a photo instead.');
    const r = await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: !!square, aspect: square ? [1, 1] : undefined });
    if (!r.canceled && r.assets[0]) onChange(fromImage(r.assets[0]));
  };
  const document = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      onChange({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null });
    }
  };
  const choose = () => {
    if (Platform.OS === 'web') return pdf ? document() : gallery();
    const options: { text: string; onPress?: () => void; style?: 'cancel' }[] = [
      { text: 'Take a photo', onPress: camera },
      { text: 'Choose a photo', onPress: gallery },
    ];
    if (pdf) options.push({ text: 'Choose a PDF', onPress: document });
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(label, undefined, options);
  };
  const isImage = value && !(value.mimeType || '').includes('pdf') && !value.name.toLowerCase().endsWith('.pdf');
  const tooBig = value?.size && value.size > 10 * 1024 * 1024;
  return (
    <View style={{ gap: 4 }}>
      <T v="labelMd" color={colors.onSurfaceVariant}>{label}</T>
      <Pressable onPress={choose} style={[st.pick, error || tooBig ? { borderColor: colors.error } : null]} accessibilityRole="button" accessibilityLabel={label}>
        {value ? (
          isImage ? <Image source={value.uri} style={st.thumb} contentFit="cover" /> : <View style={[st.thumb, st.thumbIcon]}><Icon name="picture_as_pdf" color={colors.error} /></View>
        ) : typeof existing === 'string' ? (
          <Image source={existing} style={st.thumb} contentFit="cover" />
        ) : (
          <View style={[st.thumb, st.thumbIcon]}><Icon name={existing ? 'task' : 'upload_file'} color={existing ? colors.success : colors.primary} /></View>
        )}
        <View style={{ flex: 1 }}>
          <T v="titleSm" numberOfLines={1}>{value ? value.name : existing ? 'Sent. Tap to replace' : 'Tap to add'}</T>
          <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={2}>{hint || (pdf ? 'Photo or PDF, up to 10 MB' : 'Photo, up to 5 MB')}</T>
        </View>
        {value ? (
          <Pressable onPress={() => onChange(null)} hitSlop={8} accessibilityLabel={`Remove ${label}`}><Icon name="close" color={colors.outline} /></Pressable>
        ) : <Icon name="add_a_photo" color={colors.primary} />}
      </Pressable>
      {tooBig ? <T v="bodySm" color={colors.error}>This file is over 10 MB. Choose a smaller photo or PDF.</T> : null}
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
    </View>
  );
}

export function Check({ value, onChange, children, error }: { value: boolean; onChange: (v: boolean) => void; children: ReactNode; error?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Pressable onPress={() => onChange(!value)} style={st.check} accessibilityRole="checkbox" accessibilityState={{ checked: value }}>
        <View style={[st.box, value && st.boxOn]}>{value ? <Icon name="check" size={16} color={colors.onPrimary} /> : null}</View>
        <View style={{ flex: 1 }}>{typeof children === 'string' ? <T v="bodyMd">{children}</T> : children}</View>
      </Pressable>
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
    </View>
  );
}

/** A small set of choices shown as tappable pills. */
export function Options<V extends string | number>({ label, options, value, onChange, error }: {
  label?: string; options: { value: V; label: string }[]; value: V | null | undefined; onChange: (v: V) => void; error?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="labelMd" color={colors.onSurfaceVariant}>{label}</T> : null}
      <View style={st.options}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={String(o.value)} onPress={() => onChange(o.value)} style={[st.option, on && st.optionOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <T v="labelMd" color={on ? colors.onPrimary : colors.onSurface}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
      {error ? <T v="bodySm" color={colors.error}>{error}</T> : null}
    </View>
  );
}

/** Error box for a failed form: the general message plus any field errors not shown next to a field. */
export function FormError({ error, shown = [] }: { error: unknown; shown?: string[] }) {
  if (!error) return null;
  const e = error instanceof ApiError ? error : null;
  const extra = e ? Object.entries(e.errors).filter(([k]) => !shown.includes(k.split('.')[0])).map(([, v]) => v[0]) : [];
  const lines = e ? (extra.length ? extra : Object.keys(e.errors).length ? [] : [e.message]) : [error instanceof Error ? error.message : 'Something went wrong.'];
  if (!lines.length) return <View style={st.err}><Icon name="error" color={colors.error} size={18} /><T v="bodyMd" color={colors.error} style={{ flex: 1 }}>Please fix the highlighted fields.</T></View>;
  return (
    <View style={st.err}>
      <Icon name="error" color={colors.error} size={18} />
      <View style={{ flex: 1, gap: 2 }}>{lines.map((l, i) => <T key={i} v="bodyMd" color={colors.error}>{l}</T>)}</View>
    </View>
  );
}

export function Section({ title, sub, children, icon }: { title: string; sub?: string; children: ReactNode; icon?: string }) {
  return (
    <View style={st.section}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {icon ? <Icon name={icon} color={colors.primary} /> : null}
        <T v="titleLg" style={{ flex: 1 }}>{title}</T>
      </View>
      {sub ? <T v="bodyMd" color={colors.onSurfaceVariant}>{sub}</T> : null}
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  codeRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  send: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 14, alignSelf: 'stretch', marginTop: 20, alignItems: 'center', justifyContent: 'center' },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outline, borderRadius: radius.md, padding: 10, backgroundColor: colors.surfaceLow },
  thumb: { width: 48, height: 48, borderRadius: radius.sm, backgroundColor: colors.surfaceContainer },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.outlineVariant },
  optionOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  err: { flexDirection: 'row', gap: 8, backgroundColor: colors.errorContainer, padding: space.md, borderRadius: radius.md, alignItems: 'flex-start' },
  section: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant, padding: space.lg, gap: space.md },
});

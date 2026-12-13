import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackBar } from '@/components/TopBar';
import { Button, Icon, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';

/**
 * Virtual try-on: put the garment photo over your own photo, then drag, resize and fade it to see the look.
 * Works fully on the phone; no photo is uploaded.
 */
export default function TryOn() {
  const { slug, image, name } = useLocalSearchParams<{ slug: string; image?: string; name?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const stageH = Math.round(width * 1.25);
  const [photo, setPhoto] = useState<string | null>(null);
  const [scale, setScale] = useState(0.6);
  const [opacity, setOpacity] = useState(0.9);
  const [pos, setPos] = useState({ x: width * 0.2, y: stageH * 0.22 });
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, g) => setDrag({ dx: g.dx, dy: g.dy }),
      onPanResponderRelease: (_, g) => {
        setPos((p) => ({ x: p.x + g.dx, y: p.y + g.dy }));
        setDrag({ dx: 0, dy: 0 });
      },
      onPanResponderTerminate: () => setDrag({ dx: 0, dy: 0 }),
    }),
  );

  const pick = async (camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', camera ? 'Allow camera access to take your photo.' : 'Allow photo access to choose your photo.');
    const res = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [4, 5] })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [4, 5] });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const garment = width * scale;
  return (
    <View style={{ flex: 1, backgroundColor: colors.inverseSurface }}>
      <BackBar title="Try it on" />
      <View style={{ width, height: stageH, backgroundColor: '#2A2118', overflow: 'hidden' }}>
        {photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" /> : (
          <View style={st.placeholder}>
            <Icon name="person" size={120} color="#6B5640" />
            <T v="bodyMd" color="#E3D4BD" style={{ textAlign: 'center' }}>Add a front-facing photo of yourself, standing straight in good light.</T>
          </View>
        )}
        {image ? (
          <View {...pan.panHandlers} style={{ position: 'absolute', left: pos.x + drag.dx, top: pos.y + drag.dy, width: garment, height: garment * 1.2, opacity }}>
            <Image source={image} style={{ width: '100%', height: '100%' }} contentFit="contain" />
            <View style={st.handle}><Icon name="open_with" size={16} color="#fff" /></View>
          </View>
        ) : null}
      </View>

      <View style={[st.panel, { paddingBottom: insets.bottom + space.md }]}>
        <T v="titleSm" color="#fff" numberOfLines={1}>{name ?? 'This item'}</T>
        <View style={st.controls}>
          <Control icon="zoom_out" onPress={() => setScale((s) => Math.max(0.2, s - 0.05))} label="Smaller" />
          <Control icon="zoom_in" onPress={() => setScale((s) => Math.min(1.2, s + 0.05))} label="Bigger" />
          <Control icon="opacity" onPress={() => setOpacity((o) => (o <= 0.4 ? 1 : o - 0.2))} label={`${Math.round(opacity * 100)}%`} />
          <Control icon="center_focus_strong" onPress={() => setPos({ x: (width - garment) / 2, y: stageH * 0.22 })} label="Centre" />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button kind="outline" icon="photo_camera" title="Camera" style={{ flex: 1 }} onPress={() => pick(true)} />
          <Button kind="outline" icon="photo_library" title="Gallery" style={{ flex: 1 }} onPress={() => pick(false)} />
        </View>
        <Button kind="gold" icon="shopping_bag" title="Back to product" onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/product/[slug]', params: { slug } }))} />
      </View>
    </View>
  );
}

function Control({ icon, onPress, label }: { icon: string; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} style={st.control} accessibilityLabel={label}>
      <Icon name={icon} color="#fff" />
      <T v="labelSm" color="#E3D4BD">{label}</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  placeholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 },
  handle: { position: 'absolute', right: -6, top: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  panel: { flex: 1, padding: space.lg, gap: space.md },
  controls: { flexDirection: 'row', justifyContent: 'space-around' },
  control: { alignItems: 'center', gap: 2, padding: 6, borderRadius: radius.md },
});

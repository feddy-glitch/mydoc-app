import { Linking, Platform } from 'react-native';

/** Маршрут до клиники во внешнем приложении карт (без встроенных тяжёлых карт) */
export function openRoute(branch: { lat?: number; lng?: number; address: string }) {
  const q = encodeURIComponent(branch.address);
  const ll = branch.lat ? `${branch.lat},${branch.lng}` : q;
  const url = Platform.OS === 'ios' ? `https://maps.apple.com/?daddr=${ll}` : Platform.OS === 'android' ? `geo:0,0?q=${ll}(${q})` : `https://www.google.com/maps/dir/?api=1&destination=${ll}`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://2gis.kz/search/${q}`));
}


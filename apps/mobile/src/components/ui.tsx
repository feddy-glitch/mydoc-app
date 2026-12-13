import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useApp } from '../lib/app';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Текст с учётом размера шрифта приложения. Системное увеличение шрифта тоже работает (allowFontScaling). */
export function Txt({ children, size = 16, weight = '400', color, style, numberOfLines, muted, fit }: { children: ReactNode; size?: number; weight?: TextStyle['fontWeight']; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number; muted?: boolean; /** уменьшить шрифт, чтобы длинное слово не рвалось посередине */ fit?: boolean }) {
  const { c, s } = useApp();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  // adjustsFontSizeToFit на Android рвёт слова, поэтому размер считаем по самому длинному слову.
  // shortcut: 0.68 — средняя ширина жирной буквы в долях кегля, при смене шрифта подобрать заново
  const longest = fit && typeof children === 'string' ? Math.max(...children.split(/\s+/).map((w) => w.length)) : 0;
  const fontSize = longest && width ? Math.min(size * s, width / (longest * 0.68 * Math.min(fontScale, 2))) : size * s;
  return (
    <Text numberOfLines={numberOfLines} onLayout={fit ? (e) => setWidth(e.nativeEvent.layout.width) : undefined} maxFontSizeMultiplier={2} style={[{ fontSize, fontWeight: weight, color: color ?? (muted ? c.muted : c.text), lineHeight: fontSize * 1.35 }, fit && { alignSelf: 'stretch' }, style]}>
      {children}
    </Text>
  );
}

export const H1 = ({ children }: { children: ReactNode }) => <Txt size={26} weight="800" style={{ marginBottom: 8 }}>{children}</Txt>;
export const H2 = ({ children }: { children: ReactNode }) => <Txt size={19} weight="700" style={{ marginTop: 20, marginBottom: 8 }}>{children}</Txt>;

export function Screen({ children, scroll = true, title, back = true }: { children: ReactNode; scroll?: boolean; title?: string; back?: boolean }) {
  const { c, t, s, settings } = useApp();
  const header = title ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }}>
      {back ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          style={{ minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', paddingRight: 8 }}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={26 * s} color={c.primary} />
          {settings.simple ? <Txt size={18} weight="700" color={c.primary}>{t('back')}</Txt> : null}
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt size={24} weight="800" numberOfLines={2}>{title}</Txt>
      </View>
    </View>
  ) : null;
  // На iOS место под клавиатуру у прокручиваемых экранов оставляет сам ScrollView, второй отступ не нужен
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? (scroll ? undefined : 'padding') : 'height'}>
      <NetworkBar />
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, padding: 16 }}>
          {header}
          {children}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** Явный статус связи: «В сети», «Нет соединения», «Ожидает синхронизации» + время последней синхронизации */
export function NetworkBar() {
  const { c, t, net, pending, lastSync, syncMessage, clearSyncMessage } = useApp();
  const time = lastSync ? lastSync.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—';
  const showBar = net !== 'online' || pending.length > 0;
  const bad = net !== 'online';
  return (
    <>
      {showBar ? (
        <View
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={{ backgroundColor: bad ? c.dangerSoft : c.warningSoft, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          <Ionicons name={bad ? 'cloud-offline-outline' : 'sync-outline'} size={20} color={bad ? c.danger : c.warning} />
          <Txt size={14} weight="700" color={bad ? c.danger : c.warning} style={{ flex: 1 }}>
            {net === 'offline' ? t('offline') : net === 'noserver' ? t('noServer') : t('online')}
            {pending.length ? ` · ${t('pendingSync')}: ${pending.length}` : ''} · {t('lastSync')} {time}
          </Txt>
        </View>
      ) : null}
      {syncMessage ? (
        <Pressable onPress={clearSyncMessage} accessibilityRole="button" style={{ backgroundColor: c.successSoft, padding: 12 }}>
          <Txt size={14} weight="600" color={c.success}>{syncMessage} ✕</Txt>
        </Pressable>
      ) : null}
    </>
  );
}

export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const { c } = useApp();
  const base: ViewStyle = { backgroundColor: c.card, borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: c.border };
  if (onPress)
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [base, pressed && { opacity: 0.8 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[base, style]}>{children}</View>;
}

export function Btn({ title, onPress, variant = 'primary', icon, loading, disabled, style, color }: { title: string; onPress?: () => void; variant?: 'primary' | 'outline' | 'danger' | 'ghost'; icon?: IconName; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; color?: string }) {
  const { c, s } = useApp();
  const main = color ?? (variant === 'danger' ? c.danger : c.primary);
  const filled = variant === 'primary' || variant === 'danger';
  const fg = filled ? (variant === 'danger' ? '#fff' : c.onPrimary) : main;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={({ pressed }) => [
        {
          minHeight: Math.max(48, 52 * s),
          borderRadius: 14,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: filled ? main : 'transparent',
          borderWidth: variant === 'outline' ? 2 : 0,
          borderColor: main,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={20 * s} color={fg} /> : null}
      <Txt size={17} weight="700" color={fg}>{title}</Txt>
    </Pressable>
  );
}

/** Крупная плитка для простого режима: иконка + понятная подпись */
export function BigButton({ title, icon, onPress, subtitle }: { title: string; icon: IconName; onPress: () => void; subtitle?: string }) {
  const { c, s } = useApp();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => ({
        minHeight: 88 * s,
        backgroundColor: c.card,
        borderRadius: 20,
        borderWidth: 2,
        borderColor: c.primary,
        padding: 16,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: Math.min(56 * s, 64), height: Math.min(56 * s, 64), borderRadius: 32, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={Math.min(30 * s, 36)} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={21} weight="800" fit>{title}</Txt>
        {subtitle ? <Txt size={15} muted>{subtitle}</Txt> : null}
      </View>
      <Ionicons name="chevron-forward" size={26} color={c.primary} />
    </Pressable>
  );
}

export function Row({ icon, title, subtitle, right, onPress, tone }: { icon?: IconName; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; tone?: 'danger' | 'success' | 'warning' }) {
  const { c, s } = useApp();
  const color = tone === 'danger' ? c.danger : tone === 'success' ? c.success : tone === 'warning' ? c.warning : c.primary;
  const bg = tone === 'danger' ? c.dangerSoft : tone === 'success' ? c.successSoft : tone === 'warning' ? c.warningSoft : c.primarySoft;
  return (
    <Card onPress={onPress} label={subtitle ? `${title}. ${subtitle}` : title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
      {icon ? (
        <View style={{ width: 44 * s, height: 44 * s, borderRadius: 22 * s, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={22 * s} color={color} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt size={16} weight="700">{title}</Txt>
        {subtitle ? <Txt size={14} muted>{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={20} color={c.muted} /> : null)}
    </Card>
  );
}

/** Метка статуса: всегда текст + иконка, а не только цвет */
export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'; icon?: IconName }) {
  const { c } = useApp();
  const map = { neutral: [c.bg, c.muted], success: [c.successSoft, c.success], warning: [c.warningSoft, c.warning], danger: [c.dangerSoft, c.danger], info: [c.primarySoft, c.primary] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
      {icon ? <Ionicons name={icon} size={14} color={fg} /> : null}
      <Txt size={13} weight="700" color={fg}>{label}</Txt>
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const { c } = useApp();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, borderWidth: 2, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary : c.card }}
    >
      <Txt size={15} weight="600" color={active ? c.onPrimary : c.text}>{label}</Txt>
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  const { c, s } = useApp();
  return (
    <View style={{ marginBottom: 14 }}>
      <Txt size={14} weight="700" muted style={{ marginBottom: 4 }}>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...p}
        style={[{ minHeight: 52, borderWidth: 2, borderColor: c.border, borderRadius: 12, paddingHorizontal: 14, fontSize: 17 * s, color: c.text, backgroundColor: c.card }, p.multiline && { minHeight: 100, textAlignVertical: 'top', paddingTop: 12 }, p.style]}
      />
    </View>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }} accessibilityRole="tablist">
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === o.value }}
          style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 12, backgroundColor: value === o.value ? c.primary : c.card, borderWidth: 1, borderColor: value === o.value ? c.primary : c.border }}
        >
          <Txt size={15} weight="700" color={value === o.value ? c.onPrimary : c.text}>{o.label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

export function Loading() {
  const { c } = useApp();
  return (
    <View style={{ padding: 32, alignItems: 'center' }} accessibilityLabel="Загрузка">
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const { c, t } = useApp();
  return (
    <Card style={{ backgroundColor: c.dangerSoft, borderColor: c.danger }}>
      <Txt weight="700" color={c.danger}>{error}</Txt>
      {onRetry ? <Btn title={t('retry')} variant="outline" color={c.danger} onPress={onRetry} style={{ marginTop: 10 }} /> : null}
    </Card>
  );
}

export function CacheNote({ at }: { at?: number }) {
  const { c, t } = useApp();
  if (!at) return null;
  return (
    <View style={{ backgroundColor: c.warningSoft, borderRadius: 10, padding: 10, marginBottom: 10 }}>
      <Txt size={14} weight="600" color={c.warning}>{t('fromCache')} {new Date(at).toLocaleString('ru-RU')}</Txt>
    </View>
  );
}

export function Empty({ text, icon = 'document-text-outline' }: { text: string; icon?: IconName }) {
  const { c } = useApp();
  return (
    <View style={{ padding: 28, alignItems: 'center' }}>
      <Ionicons name={icon} size={40} color={c.muted} />
      <Txt muted style={{ marginTop: 8, textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}

/** Понятное подтверждение важного действия (без системных Alert, работает везде) */
export function Confirm({ visible, text, yes, no, onYes, onNo, danger }: { visible: boolean; text: string; yes: string; no: string; onYes: () => void; onNo: () => void; danger?: boolean }) {
  const { c } = useApp();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onNo}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: c.card, borderRadius: 20, padding: 20, gap: 12 }} accessibilityViewIsModal>
          <Txt size={20} weight="700">{text}</Txt>
          <Btn title={yes} variant={danger ? 'danger' : 'primary'} onPress={onYes} />
          <Btn title={no} variant="outline" onPress={onNo} />
        </View>
      </View>
    </Modal>
  );
}

import { Switch, View } from 'react-native';
import { Card, Chip, Screen, Txt } from '../components/ui';
import { LANG_NAMES, type Lang } from '../i18n';
import { API_URL } from '../lib/api';
import { useApp } from '../lib/app';

export default function Settings() {
  const { t, c, settings, setSettings } = useApp();
  return (
    <Screen title={t('settings')}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt size={19} weight="800">{t('simpleMode')}</Txt>
          <Txt muted>{t('simpleModeHint')}</Txt>
        </View>
        <Switch accessibilityLabel={t('simpleMode')} value={settings.simple} onValueChange={(v) => setSettings({ simple: v })} trackColor={{ true: c.primary }} style={{ transform: [{ scale: 1.3 }] }} />
      </Card>
      <Card>
        <Txt weight="800" style={{ marginBottom: 8 }}>{t('language')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(LANG_NAMES) as Lang[]).map((l) => <Chip key={l} label={LANG_NAMES[l]} active={settings.lang === l} onPress={() => setSettings({ lang: l })} />)}
        </View>
      </Card>
      <Card>
        <Txt weight="800" style={{ marginBottom: 8 }}>{t('textSize')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([[1, t('textNormal')], [1.2, t('textLarge')], [1.4, t('textXL')]] as const).map(([v, l]) => <Chip key={v} label={l} active={settings.textScale === v} onPress={() => setSettings({ textScale: v })} />)}
        </View>
        <Txt muted size={13} style={{ marginTop: 8 }}>Системное увеличение шрифта телефона тоже учитывается.</Txt>
      </Card>
      <Card>
        <Txt weight="800" style={{ marginBottom: 8 }}>{t('theme')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]] as const).map(([v, l]) => <Chip key={v} label={l} active={settings.theme === v} onPress={() => setSettings({ theme: v })} />)}
        </View>
      </Card>
      <Card>
        <Txt weight="800">О приложении</Txt>
        <Txt muted size={14}>MyDoc · прототип для MedTech Hackathon. {t('demoModeNote')}</Txt>
        <Txt muted size={13}>API: {API_URL}</Txt>
      </Card>
    </Screen>
  );
}

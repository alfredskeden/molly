import { View } from 'react-native';

import { InkButton, Panel, Text } from '@/components/ui';

import { WAKE_STEP } from './use-tomorrow';

/**
 * Under the forecast ring, in place of the tiles (nothing is logged on a forecast): the assumed wake with
 * its ±15 min steppers, a warning once the wake is far from the usual mornings, and the disclaimer.
 */
export function ForecastPanel({
  wakeLine,
  offRange,
  disclaimer,
  onStep,
}: {
  /** `Assuming wake at 06:45 (usual)`. */
  wakeLine: string;
  offRange: boolean;
  disclaimer: string;
  onStep: (minutes: number) => void;
}) {
  return (
    <Panel className="gap-2.5 px-3 pb-3.5 pt-3">
      <View className="flex-row items-center gap-2">
        <InkButton label={`− ${WAKE_STEP}`} accessibilityLabel={`Wake ${WAKE_STEP} minutes earlier`} onPress={() => onStep(-WAKE_STEP)} />
        <Text testID="forecast-wake" accessibilityLiveRegion="polite" className="flex-1 text-center text-label font-extrabold tabular-nums">
          {wakeLine}
        </Text>
        <InkButton label={`+ ${WAKE_STEP}`} accessibilityLabel={`Wake ${WAKE_STEP} minutes later`} onPress={() => onStep(WAKE_STEP)} />
      </View>
      {offRange && (
        <Text className="text-caption font-bold text-ink">Far from the usual mornings: this forecast is likely off.</Text>
      )}
      <Text className="text-xs font-bold text-muted">{disclaimer}</Text>
    </Panel>
  );
}

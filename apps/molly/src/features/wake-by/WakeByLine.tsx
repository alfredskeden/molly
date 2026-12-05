import { useState } from 'react';
import { View } from 'react-native';

import { Pressable } from '@/components/pressable';
import { Text } from '@/components/ui';
import { Glyph } from '@/theme/Glyph';

import type { WakeByText } from './model';

/**
 * Above the window row while a nap runs, for a child with Suggest wake time on: when to wake for
 * bedtime. Tapping shows, in place, where the numbers come from and the disclaimer; again hides them.
 */
export function WakeByLine({ text }: { text: WakeByText }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      testID="wake-by"
      accessibilityRole="button"
      accessibilityLabel={open ? `${text.spoken} ${text.detail.join('. ')}.` : text.spoken}
      accessibilityHint={open ? 'Hides the details' : 'Shows where this comes from'}
      aria-expanded={open}
      onPress={() => setOpen((current) => !current)}
      className="active:opacity-70"
    >
      <View className="min-h-9 flex-row items-center gap-2.5 px-1.5">
        <Glyph name="wb_sunny" filled size={16} color="sleep-ink" />
        <Text numberOfLines={2} maxFontSizeMultiplier={1.4} className="flex-1 text-label font-extrabold tabular-nums">
          {text.line}
        </Text>
      </View>
      {open && (
        <View testID="wake-by-detail" className="gap-0.5 pl-[32px] pr-1.5">
          {text.detail.map((line, index) => (
            <Text key={line} className={index === text.detail.length - 1 ? 'text-xs font-bold text-muted' : 'text-caption font-bold tabular-nums'}>
              {line}
            </Text>
          ))}
        </View>
      )}
    </Pressable>
  );
}

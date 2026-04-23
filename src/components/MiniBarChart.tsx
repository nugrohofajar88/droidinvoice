import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  labels: string[];
  data: number[];
  color?: string;
};

export const MiniBarChart = ({ labels, data, color = '#0f766e' }: Props) => {
  const safeValues = data.map((value) => Math.max(value || 0, 0));
  const maxValue = Math.max(...safeValues, 1);

  return (
    <View style={styles.card}>
      <View style={styles.chartRow}>
        {safeValues.map((value, index) => {
          const heightPct = Math.max((value / maxValue) * 100, value > 0 ? 14 : 6);

          return (
            <View key={`${labels[index] ?? 'item'}-${index}`} style={styles.barColumn}>
              <Text style={styles.topValue}>{value.toLocaleString('id-ID')}</Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${heightPct}%`,
                      backgroundColor: color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.barLabel}>{labels[index] ?? '-'}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 180,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  topValue: {
    color: '#475569',
    fontSize: 10,
    fontWeight: '700',
  },
  track: {
    width: '100%',
    height: 110,
    backgroundColor: '#ecfeff',
    borderRadius: 999,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    minHeight: 6,
    borderRadius: 999,
  },
  barLabel: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});

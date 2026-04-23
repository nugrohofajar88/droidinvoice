import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  label: string;
  value: string;
};

export const DetailRow = ({ label, value }: Props) => {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf2f7',
  },
  label: {
    flex: 1,
    color: '#64748b',
    fontSize: 13,
  },
  value: {
    flex: 1,
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
});

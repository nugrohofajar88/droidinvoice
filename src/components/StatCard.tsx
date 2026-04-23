import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Props = {
  label: string;
  value: string;
  accent?: string;
};

export const StatCard = ({ label, value, accent = '#0f766e' }: Props) => {
  return (
    <View style={[styles.card, { borderLeftColor: accent }]}> 
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderLeftWidth: 5,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  label: {
    color: '#64748b',
    fontSize: 13,
    marginBottom: 8,
  },
  value: {
    color: '#0f172a',
    fontSize: 20,
    fontWeight: '700',
  },
});

import * as SecureStore from 'expo-secure-store';
import { SessionData } from '../types';

const SESSION_KEY = 'pioneer-cnc-mobile-session';

export const saveSession = async (session: SessionData) => {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
};

export const getSession = async (): Promise<SessionData | null> => {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as SessionData;
  } catch {
    return null;
  }
};

export const clearSession = async () => {
  await SecureStore.deleteItemAsync(SESSION_KEY);
};

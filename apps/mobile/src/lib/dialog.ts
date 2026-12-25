import { create } from 'zustand';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}
export interface DialogRequest {
  id: number;
  title: string;
  message?: string;
  buttons: DialogButton[];
  onDismiss?: () => void;
}

interface DialogStore {
  queue: DialogRequest[];
  close: () => void;
}

let seq = 0;

/** Messages wait their turn, so a second one never hides the first. */
export const useDialogStore = create<DialogStore>((set) => ({
  queue: [],
  close: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

/** Same arguments as React Native's `Alert.alert`, shown in the app's own style and in the right direction. */
export function showDialog(title: string, message?: string, buttons: DialogButton[] = [], options: { onDismiss?: () => void } = {}): void {
  useDialogStore.setState((s) => ({ queue: [...s.queue, { id: ++seq, title, message, buttons, onDismiss: options.onDismiss }] }));
}

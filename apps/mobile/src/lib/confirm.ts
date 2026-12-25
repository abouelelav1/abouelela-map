import { showDialog } from './dialog';

/** Yes/no confirmation for destructive actions. */
export function confirmAction(message: string, labels: { confirm: string; cancel: string }): Promise<boolean> {
  return new Promise((resolve) => {
    showDialog(message, undefined, [
      { text: labels.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: labels.confirm, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

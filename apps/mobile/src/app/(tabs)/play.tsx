import { Redirect } from 'expo-router';

/**
 * The centre Draft button of the tab bar. Its press is intercepted in the tabs layout and opens
 * the Draft Assistant as a full screen; this route only exists for the button (and a deep link
 * to /play lands on the Draft too).
 */
export default function PlayTab() {
  return <Redirect href="/draft" />;
}

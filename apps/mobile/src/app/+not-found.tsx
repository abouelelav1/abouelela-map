import { Redirect } from 'expo-router';

/** A link that leads nowhere (empty, old or mistyped) opens Home (owner decision 2026-12-25). */
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}

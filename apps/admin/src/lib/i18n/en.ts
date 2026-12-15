export const en = {
  app: {
    name: 'ABOUELELA MAP',
    console: 'Admin Console',
    disclaimer: 'ABOUELELA MAP is an independent companion platform and is not affiliated with or endorsed by Moonton.',
  },
  login: {
    title: 'Sign in to the admin console',
    subtitle: 'For the content and operations team only.',
    email: 'Email',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    notice: 'Access is granted by a super admin. Player accounts cannot sign in here.',
    errors: {
      missing_fields: 'Enter your email and password.',
      invalid_email: 'Enter a valid email address.',
      invalid_credentials: 'Email or password is incorrect.',
      email_not_confirmed: 'Confirm your email address first, then sign in.',
      no_access: 'This account does not have admin access.',
      rate_limited: 'Too many attempts. Wait a minute and try again.',
      network: 'Could not reach the server. Check your connection and try again.',
      unknown: 'Something went wrong. Try again.',
    },
  },
  noAccess: {
    title: 'No admin access',
    body: 'You are signed in, but this account has no admin role. Ask a super admin to grant you access, then sign in again.',
    signedInAs: 'Signed in as',
    signOut: 'Sign out',
  },
  notConfigured: {
    title: 'Supabase is not configured',
    body: 'The admin console needs the project URL and the public anon key before anyone can sign in.',
    problems: {
      missing: 'NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not set.',
      invalid_url: 'NEXT_PUBLIC_SUPABASE_URL is not a valid https URL.',
      placeholder: 'The values are still the placeholders from .env.example.',
      service_role_key: 'The key is a service-role / secret key. Never put it in a NEXT_PUBLIC_ variable — use the anon (publishable) key.',
    },
    stepsTitle: 'How to fix it',
    steps: [
      'Copy apps/admin/.env.example to apps/admin/.env.local.',
      'Paste the Project URL and the anon / publishable key from Supabase → Project Settings → API.',
      'Restart the admin server.',
    ],
  },
  shell: {
    overview: 'Overview',
    signOut: 'Sign out',
    language: 'العربية',
    menu: 'Admin navigation',
  },
  roles: {
    super_admin: 'Super admin',
    content_editor: 'Content editor',
  },
  capabilities: {
    'content.read': 'Read all game data, including drafts',
    'content.write': 'Create and edit heroes, skills, items, counters and builds',
    'content.publish': 'Publish content to the app',
    'audit.read': 'Read the audit log',
    'admins.manage': 'Grant and revoke admin roles',
  },
  overview: {
    welcome: 'Welcome back',
    account: 'Your account',
    email: 'Email',
    role: 'Role',
    lastSignIn: 'Last sign-in',
    permissions: 'What you can do',
    connection: 'System status',
    connected: 'Connected to Supabase',
    currentPatch: 'Current patch',
    noPatch: 'No current game version is set yet.',
    dbError: 'Could not read the game versions table.',
    rls: 'Every change runs under your own account and Row Level Security, and is written to the audit log.',
  },
  common: {
    retry: 'Try again',
    errorTitle: 'Something went wrong',
    errorBody: 'The page could not be loaded. Your data is safe.',
    loading: 'Loading…',
    notFoundTitle: 'Page not found',
    notFoundBody: 'This page does not exist or was moved.',
    backHome: 'Back to overview',
    never: 'Never',
  },
};

/** Same keys, any text: the Arabic dictionary must match this shape exactly. */
type Widen<T> = T extends string ? string : T extends readonly string[] ? readonly string[] : { [K in keyof T]: Widen<T[K]> };
export type Dictionary = Widen<typeof en>;

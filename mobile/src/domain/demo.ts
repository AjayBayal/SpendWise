export const demoIdentity = { name: 'Aanya', email: 'aanya@example.invalid', password: 'SpendWiseDemo8' } as const;

export function validateDemoCredentials(email: string, password: string) {
  return {
    email: email === demoIdentity.email ? undefined : 'Use the fictional demo email.',
    password: password === demoIdentity.password ? undefined : 'Use the supplied demo password.',
  };
}

export const notificationGroups = ['Bills', 'Repayments', 'Subscriptions', 'Budgets', 'Savings'] as const;
export type NotificationGroup = typeof notificationGroups[number];

export function markNotifications(read: ReadonlySet<string>, ids: readonly string[]) {
  return new Set([...read, ...ids]);
}

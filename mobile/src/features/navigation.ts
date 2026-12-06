export const destinations = ['Home', 'Activity', 'Bills', 'More'] as const;
export const bottomItems = ['Home', 'Activity', 'Add', 'Bills', 'More'] as const;
export const addItems = ['Add expense', 'Add income', 'Transfer funds'] as const;
export type AddItem = typeof addItems[number];
export const accountsEntryPoints = ['Home', 'More'] as const;

/** Office spending. All of these reduce profit. */
export const EXPENSE_CATEGORIES = [
  "Office rent",
  "Salaries",
  "Electricity & gas",
  "Internet & phone",
  "Office supplies",
  "Tea & food",
  "Transport",
  "Marketing",
  "Bank charges",
  "Repairs",
  "Other expense",
] as const;

/** The owner taking money out. It lowers money in hand, not profit. */
export const OWNER_OUT = "Owner took money";

/** Money coming in that is not from a customer. */
export const OTHER_INCOME = "Other income"; // counts as profit
export const OWNER_IN = "Owner added money"; // not profit
export const OPENING = "Opening balance"; // not profit

export const OUT_CATEGORIES = [...EXPENSE_CATEGORIES, OWNER_OUT];
export const IN_CATEGORIES = [OPENING, OWNER_IN, OTHER_INCOME];

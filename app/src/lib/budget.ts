import type { Expense, ExpenseCategory, Trip } from '@/data/types';
import { daysBetween, tripLength } from '@/lib/dates';

export type PaceStatus = 'on' | 'tight' | 'over';

export type BudgetSummary = {
  spentMinor: number;
  remainingMinor: number;
  percentUsed: number; // 0-100+, whole number
  crossed80: boolean;
  byCategory: { category: ExpenseCategory; minor: number }[];
  pace:
    | { state: 'before'; daysUntil: number }
    | { state: 'during'; dayNumber: number; tripDays: number; projectedMinor: number; status: PaceStatus }
    | { state: 'after'; finalMinor: number };
};

/**
 * Budget totals and pace meter, as specified in docs/business-rules.md:
 * - spent = sum of convertedMinor (already in the trip currency)
 * - 80% warning when spent >= 0.8 x budget (budget 0 never warns)
 * - during the trip: projected = spent / days so far x trip days;
 *   on pace if <= budget, tight if <= 110%, over above that
 */
export function summarizeBudget(trip: Trip, expenses: Expense[], today: string): BudgetSummary {
  const tripExpenses = expenses.filter((e) => e.tripId === trip.id);
  const spentMinor = tripExpenses.reduce((sum, e) => sum + e.convertedMinor, 0);
  const remainingMinor = trip.budgetMinor - spentMinor;
  const percentUsed = trip.budgetMinor > 0 ? Math.round((spentMinor / trip.budgetMinor) * 100) : 0;
  const crossed80 = trip.budgetMinor > 0 && spentMinor >= 0.8 * trip.budgetMinor;

  const totals = new Map<ExpenseCategory, number>();
  for (const e of tripExpenses) totals.set(e.category, (totals.get(e.category) ?? 0) + e.convertedMinor);
  const byCategory = [...totals.entries()]
    .map(([category, minor]) => ({ category, minor }))
    .sort((a, b) => b.minor - a.minor);

  const tripDays = tripLength(trip.startDate, trip.endDate);
  let pace: BudgetSummary['pace'];
  if (today < trip.startDate) {
    pace = { state: 'before', daysUntil: daysBetween(today, trip.startDate) };
  } else if (today > trip.endDate) {
    pace = { state: 'after', finalMinor: spentMinor };
  } else {
    const dayNumber = Math.max(1, daysBetween(trip.startDate, today) + 1);
    const projectedMinor = Math.round((spentMinor / dayNumber) * tripDays);
    const status: PaceStatus =
      projectedMinor <= trip.budgetMinor ? 'on' : projectedMinor <= trip.budgetMinor * 1.1 ? 'tight' : 'over';
    pace = { state: 'during', dayNumber, tripDays, projectedMinor, status };
  }

  return { spentMinor, remainingMinor, percentUsed, crossed80, byCategory, pace };
}

export const PACE_LABEL: Record<PaceStatus, string> = { on: 'On pace', tight: 'Tight', over: 'Over pace' };

import { getRegisteredPushToken } from '@/components/PushRegistrar';
import { call, logOut } from '@/data/remote';
import type { Action, State } from '@/state/AppStore';

/**
 * Saves one app change to Back4App by calling the matching Cloud Function
 * (cloud/functions/data.js). Runs after the screen has already updated.
 * `prev` and `next` are the app state before and after the change, so new items
 * (with the ids the app gave them) can be found by comparing the two.
 *
 * Returns { reload: true } when the server changes more than the app can predict.
 */
export async function syncAction(action: Action, prev: State, next: State): Promise<{ reload?: boolean } | void> {
  switch (action.type) {
    case 'signOut': {
      const token = getRegisteredPushToken();
      if (token) await call('unregisterDevice', { expoToken: token }).catch(() => undefined);
      await logOut();
      return;
    }
    case 'setPreferences':
      await call('savePreferences', { preferences: next.preferences });
      return;
    case 'updateProfile':
      await call('updateProfile', { name: action.name, email: action.email });
      return;
    case 'toggleFavorite':
      await call('toggleFavorite', { id: action.id });
      return;

    case 'createTrip':
      await call('saveTrip', { trip: action.trip });
      await call('syncPacking', { tripId: action.trip.id, items: next.packing.filter((p) => p.tripId === action.trip.id) });
      return { reload: true }; // picks up the owner row the server made
    case 'updateTrip':
      await call('saveTrip', { trip: action.trip });
      return;
    case 'deleteTrip':
      await call('deleteTrip', { tripId: action.tripId });
      return;

    case 'setActivities':
      await call('saveItinerary', { tripId: action.tripId, activities: action.activities });
      return;

    case 'addExpense':
      await call('saveExpense', { expense: action.expense, simulateFailure: next.simulateApiFailure });
      return { reload: true }; // the server converts at the real rate of that day
    case 'deleteExpense':
      await call('deleteExpense', { expenseId: action.id });
      return;

    case 'togglePacking': {
      const item = next.packing.find((p) => p.id === action.id);
      if (item) await call('setPackingCompleted', { itemId: item.id, completed: item.completed });
      return;
    }
    case 'addPacking': {
      const before = new Set(prev.packing.map((p) => p.id));
      const added = next.packing.find((p) => !before.has(p.id));
      if (added) await call('savePackingItem', { item: added });
      return;
    }
    case 'deletePacking':
      await call('deletePackingItem', { itemId: action.id });
      return;
    case 'regeneratePacking':
      // Spec: generatePackingList runs on the server with the latest forecast.
      await call('generatePackingList', { tripId: action.tripId, simulateFailure: next.simulateApiFailure });
      return { reload: true };

    case 'inviteMember': {
      const before = new Set(prev.members.map((m) => m.id));
      const added = next.members.find((m) => !before.has(m.id));
      if (added) await call('inviteMember', { member: added });
      return { reload: true }; // the server links existing accounts and their names
    }
    case 'removeMember':
      await call('removeMember', { memberId: action.id });
      return;
    case 'respondInvite': {
      const inviteId = prev.notifications.find((n) => n.id === action.notificationId)?.inviteId;
      if (inviteId) await call('respondInvite', { memberId: inviteId, accept: action.accept });
      return { reload: true }; // an accepted trip appears with all its data
    }

    case 'markRead':
      if (!action.id.startsWith('local-')) await call('markRead', { notificationId: action.id });
      return;
    case 'markAllRead':
      await call('markRead', { all: true });
      return;

    default:
      // finishOnboarding, addNotification, setSimulateApiFailure, setDisplayCurrency, hydrate...
      // stay on this phone.
      return;
  }
}

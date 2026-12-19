/**
 * Server side of the packing merge rule (docs/business-rules.md): regenerating
 * suggestions never deletes items added by hand or items already ticked.
 * Pure function so it can be tested without Parse.
 *
 * @param existing [{ key, label, source, completed }]
 * @param incoming [{ key, label, reason }]  the app's newly suggested items
 * @returns {{ remove: string[], add: object[] }} keys to delete and items to create
 */
function planPackingSync(existing, incoming) {
  const norm = (s) => s.trim().toLowerCase();
  const incomingLabels = new Set(incoming.map((i) => norm(i.label)));
  const remove = existing
    .filter((e) => e.source === 'suggested' && !e.completed && !incomingLabels.has(norm(e.label)))
    .map((e) => e.key);
  const removed = new Set(remove);
  const kept = new Set(existing.filter((e) => !removed.has(e.key)).map((e) => norm(e.label)));
  const add = [];
  for (const item of incoming) {
    const label = norm(item.label);
    if (!kept.has(label)) {
      kept.add(label);
      add.push(item);
    }
  }
  return { remove, add };
}

module.exports = { planPackingSync };

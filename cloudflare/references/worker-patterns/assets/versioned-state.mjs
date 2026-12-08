// Use inside a Durable Object. Migrations and transition are synchronous,
// deterministic functions because storage.transaction() can retry them.
export function updateVersionedState(storage, key, initial, migrations, transition) {
  return storage.transaction(async txn => {
    const saved = await txn.get(key) ?? { version: 0, value: initial() };
    const latest = migrations.length;
    if (!Number.isInteger(saved.version) || saved.version < 0 || saved.version > latest) {
      throw new Error('Unsupported state version');
    }

    let value = saved.value;
    for (let version = saved.version; version < latest; version += 1) {
      value = migrations[version](value);
    }
    const { value: updated, result } = transition(value);
    await txn.put(key, { version: latest, value: updated });
    return result;
  });
}

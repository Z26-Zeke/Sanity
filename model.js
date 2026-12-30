import { canLink, periods } from "./features.js";
export function validate(items) {
  const fail = () => {
    throw Error("Invalid workspace");
  };
  if (
    !Array.isArray(items) ||
    items.length > 10000 ||
    new Blob([JSON.stringify(items)]).size > 1200000
  )
    fail();
  const index = new Map();
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) fail();
    const {
      id,
      t,
      p,
      name,
      color,
      count,
      target,
      unit,
      status,
      time,
      end,
      date,
      symbol,
    } = item;
    if (
      Object.keys(item).some(
        (k) =>
          ![
            "id",
            "t",
            "p",
            "name",
            "color",
            "count",
            "target",
            "unit",
            "status",
            "time",
            "end",
            "date",
            "symbol",
            "repeat",
            "history",
          ].includes(k),
      )
    )
      fail();
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      index.has(id) ||
      !Number.isSafeInteger(p) ||
      p < 0 ||
      ![0, 1, 2, 3, 4, 5].includes(t)
    )
      fail();
    if (typeof name !== "string" || !name.trim() || name.length > 100) fail();
    if (
      color !== undefined &&
      (typeof color !== "string" ||
        (color !== "" && !/^#[0-9a-f]{6}$/i.test(color)))
    )
      fail();
    if (
      symbol !== undefined &&
      !["book", "heart", "work", "coin", "Goals"].includes(symbol)
    )
      fail();
    if (
      t === 1 &&
      (!Number.isSafeInteger(count) ||
        !Number.isSafeInteger(target) ||
        count < 0 ||
        target < 1 ||
        count > target ||
        typeof unit !== "string" ||
        unit.length > 32)
    )
      fail();
    if (t === 5 && (!periods.includes(item.repeat) || !date)) fail();
    if (item.history !== undefined) {
      if (
        ![3, 4].includes(t) ||
        !item.history ||
        typeof item.history !== "object" ||
        Array.isArray(item.history)
      )
        fail();
      for (const [key, status] of Object.entries(item.history))
        if (!/^\d{4}-\d\d-\d\d$/.test(key) || ![1, 2].includes(status)) fail();
    }
    if ([3, 4].includes(t) && ![0, 1, 2].includes(status)) fail();
    for (const value of [time, end])
      if (
        value !== undefined &&
        (typeof value !== "string" ||
          (value && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)))
      )
        fail();
    if (
      date !== undefined &&
      (typeof date !== "string" || (date && !/^\d{4}-\d\d-\d\d$/.test(date)))
    )
      fail();
    index.set(id, item);
  }
  for (const { p, t } of items) {
    const parent = index.get(p);
    if (
      (p && (!parent || !canLink(t, parent.t))) ||
      (t === 4 && parent?.t !== 3)
    )
      fail();
  }
  return items;
}
export function decision(local, remote) {
  if (!local.dirty) return "pull";
  if (local.change === remote.change_id) return "ack";
  if (local.revision !== remote.revision) return "conflict";
  return "push";
}

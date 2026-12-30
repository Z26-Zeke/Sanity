export const periods = ["Daily", "Weekdays", "Weekly", "Monthly"];
export function canLink(type, parent) {
  if (type === 5) return [0, 1, 2].includes(parent);
  if (type === 4) return parent === 3;
  if (type === 3) return [0, 1, 2, 5].includes(parent);
  return parent < type;
}
export function occurs(routine, key) {
  if (!routine.date || key < routine.date) return false;
  const date = new Date(key + "T12:00");
  const start = new Date(routine.date + "T12:00");
  if (routine.repeat === "Weekdays")
    return date.getDay() > 0 && date.getDay() < 6;
  if (routine.repeat === "Weekly") return start.getDay() === date.getDay();
  if (routine.repeat === "Monthly") {
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    return date.getDate() === Math.min(start.getDate(), last);
  }
  return true;
}
export function starter(today) {
  const names = [
    "Personal growth",
    "Health & fitness",
    "Career",
    "Finances",
    "Relationships",
    "Family & friends",
    "Spirituality",
    "Fun & recreation",
    "Home & environment",
  ];
  const colors = [
    "#7656e5",
    "#138d77",
    "#3779db",
    "#bf6829",
    "#cf568b",
    "#ce4951",
    "#9256da",
    "#087da6",
    "#609330",
  ];
  const domains = names.map((name, i) => ({
    name,
    id: i + 1,
    p: 0,
    t: 0,
    color: colors[i],
    symbol: [
      "book",
      "heart",
      "work",
      "coin",
      "heart",
      "heart",
      "Goals",
      "heart",
      "Goals",
    ][i],
  }));
  return [
    ...domains,
    { id: 10, t: 2, p: 1, name: "Get started with Sanity" },
    {
      id: 11,
      t: 1,
      p: 1,
      name: "Read 12 books",
      count: 3,
      target: 12,
      unit: "books",
    },
    {
      id: 12,
      t: 5,
      p: 11,
      name: "Evening reading",
      date: today,
      time: "20:00",
      end: "20:20",
      repeat: "Daily",
    },
    ...[
      "Explore your life domains and rename one",
      "Try the + on a goal to log progress",
      "Open Calendar and schedule a task",
      "Check off these tasks to finish this project",
      "Read for 20 minutes",
    ].map((name, i) => ({
      name,
      id: 13 + i,
      p: i === 4 ? 12 : 10,
      t: 3,
      status: 0,
      date: i === 4 ? "" : today,
      time: "",
      end: "",
    })),
  ];
}

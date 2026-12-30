const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  view = $("article"),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
import { canLink, periods, occurs, starter } from "./features.js";
const paths = {
  Routines:
    "M20 9a8 8 0 0 0-14-3L3 9m0-6v6h6M4 15a8 8 0 0 0 14 3l3-3m0 6v-6h-6",
  Dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  Tasks: "M3 6l2 2 4-5 M12 6h9 M3 16l2 2 4-5 M12 16h9",
  Projects: "M3 5h7l2 3h9v12H3z",
  Goals:
    "M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9 M16 8V4l4-3v4h3l-4 3z",
  Kanban: "M3 4h18v16H3z M9 4v16 M15 4v16",
  Graph:
    "M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M2 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M16 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M10 8l-4 7 M14 8l4 7 M8 18h8",
  Calendar: "M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
  menu: "M3 5h18 M3 12h18 M3 19h18",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  heart: "M12 21L3 12C-2 4 8 0 12 7 16 0 26 4 21 12Z",
  work: "M3 7h18v13H3z M9 7V4h6v3 M3 12q9 4 18 0 M12 12v3",
  coin: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M15 8h-5a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H9 M12 6v12",
  plus: "M5 12h14 M12 5v14",
  check: "M6 12l4 4 8-9",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
function art() {
  let seed = 12,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let trees = "";
  for (let i = 0; i < 145; i++) {
    let x = rand() * 720,
      y = 190 - 39 * Math.cos((x - 735) / 100) - x * 0.02,
      h = (5 + rand() ** 3 * 48) * (x / 720 + 0.2);
    trees +=
      '<path transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      h / 60 +
      ')" d="M0 -60L-9 -35H-5L-13 -20H-8L-16 0H16L8 -20H13L5 -35H9Z"/>';
  }
  return `<svg viewBox="0 0 720 200" preserveAspectRatio="none"><defs><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white"/></linearGradient><mask id="m"><rect width="720" height="200" fill="url(#fade)"/></mask></defs><g mask="url(#m)"><circle cx="493" cy="91" r="51" fill="#fff3d9"/><path fill="color-mix(in srgb,currentColor 36%, white)" d="M0 170L166 107 222 123 317 72 369 97 409 88 519 126 640 46 720 75V200H0Z"/><path fill="color-mix(in srgb,currentColor 54%, white)" d="M0 190L191 128 260 142 356 101 490 150 629 84 667 91 720 63V200H0Z"/><path fill="color-mix(in srgb,currentColor 72%, white)" d="M0 170Q170 109 320 148T526 146L720 88V200H0Z"/><path fill="color-mix(in srgb,currentColor 86%, white)" d="M0 200Q150 139 316 171T554 158L720 115V200Z"/><g fill="color-mix(in srgb,currentColor 59%, #141c36)">${trees}<path d="M0 200Q118 132 303 191T604 163L720 131V200Z"/></g><path stroke="color-mix(in srgb,currentColor 68%, #141c36)" fill="none" stroke-width="1.6" d="M340 43q6 0 8 5 2-6 9-7m17 17q4 0 6 4 2-5 7-5m-78 4q4 0 6 4 2-5 7-6"/></g></svg>`;
}
const dateKey = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-"),
  day = (key, n = 0) => {
    let d = new Date(key + "T12:00");
    d.setDate(d.getDate() + n);
    return d;
  };
let today = dateKey(new Date()),
  selected = today,
  page = "Dashboard",
  focusId = 0;
const colors = [
    "#7656e5",
    "#148e78",
    "#3876db",
    "#d5772b",
    "#d85888",
    "#7358db",
  ],
  symbols = ["book", "heart", "work", "coin", "heart", "Goals"],
  statuses = ["To do", "In progress", "Done"],
  types = ["Domain", "Goal", "Project", "Task", "Subtask", "Routine"];
let data = [];
const by = (id) => data.find((a) => a.id === +id),
  children = (id) => data.filter((a) => a.p === id),
  desc = (id) => children(id).flatMap((a) => [a, ...desc(a.id)]),
  domain = (a) => (a?.p ? domain(by(a.p)) : a || {}),
  color = (a) => a?.color || (a?.p ? color(by(a.p)) : null) || colors[0],
  tasks = () => data.filter((a) => a.t === 3 || a.t === 4),
  done = (a) => (a.t === 1 ? a.count >= a.target : checkStatus(a) === 2),
  menu = () => document.body.classList.toggle("open");
function go(to, id = 0) {
  page = to;
  focusId = id;
  document.body.classList.remove("open");
  modal.close();
  render();
  scrollTo(0, 0);
}
function save() {
  modal.close();
  persist();
  render();
}
function adjust(id, n) {
  let a = by(id);
  let old = 100 - (100 * a.count) / a.target;
  a.count = Math.min(a.target, Math.max(0, a.count + n));
  save();
  document.querySelectorAll(".tank").forEach((el) => {
    if (
      +el.nextElementSibling.dataset.action.split(",")[1].split(")")[0] === id
    )
      el.style.setProperty("--old", old + "%");
  });
}
function move(id, status) {
  let a = by(id);
  setStatus(a, +status);
  if (+status === 2) desc(id).forEach((b) => setStatus(b, 2));
  else if (by(a.p)?.t === 3 && done(by(a.p))) setStatus(by(a.p), 1);
  save();
}
const list = (items, fn) =>
    items.map((x) => fn(x)).join("") || "<p class=empty>Nothing here yet.</p>",
  track = (a, n) =>
    `<div class=track style="--c:${color(a)}"><i style="width:${n}%"></i></div>`;
function tour() {
  const slides = [
    [
      "Dashboard",
      "Welcome to Sanity",
      "Your dashboard brings today’s work, measurable goals and active projects together.",
    ],
    [
      "Graph",
      "Organize your life",
      "Use the + beside Life domains to add an area. Open a domain to create projects and goals inside it.",
    ],
    [
      "Projects",
      "Finish a project",
      "Open a project and check off each task. When the last one is done, the progress bar fills and the project is complete.",
    ],
    [
      "Goals",
      "Measure what matters",
      "Tap + when you make progress. A task checkoff tracks effort separately from your goal total.",
    ],
    [
      "Routines",
      "Build a rhythm",
      "Create a routine under a project or goal. Its checklist starts fresh for each scheduled day.",
    ],
    [
      "Calendar",
      "Plan your time",
      "Switch between day, week, month and year. Google Calendar imports can go straight into a domain, project, goal or routine.",
    ],
  ];
  let index = 0;
  function draw() {
    const [symbol, title, description] = slides[index];
    show(`<section class="tour"><div class=between><small>Getting started · ${index + 1} of ${slides.length}</small><button data-action="closeDialog()">Skip tour</button></div>
 <div class=tourArt>${index === 0 ? mark : icon(symbol)}</div>
 <h2>${title}</h2><p>${description}</p>
 <div class=between><button id=previous ${index ? "" : "disabled"}>Back</button><div class=dots>${slides.map((_, i) => `<i class="${i === index ? "current" : ""}"></i>`).join("")}</div><button class=primary id=next>${index === slides.length - 1 ? "Finish" : "Next"}</button></div></section>`);
    $("#previous").onclick = () => {
      index--;
      draw();
    };
    $("#next").onclick = () => {
      if (++index === slides.length) modal.close();
      else draw();
    };
  }
  draw();
}
function routineFor(item) {
  const task = item?.t === 4 ? by(item.p) : item;
  const parent = by(task?.p);
  return parent?.t === 5 ? parent : null;
}
function checkStatus(item, date = selected) {
  const routine = routineFor(item);
  if (!routine) return item.status;
  return item.history?.[date] ?? 0;
}
function setStatus(item, value) {
  if (routineFor(item)) {
    item.history ??= {};
    if (value) item.history[selected] = value;
    else delete item.history[selected];
  } else item.status = value;
}
function onDate(item, key) {
  if (item.t === 5) return occurs(item, key);
  const routine = routineFor(item);
  return routine ? occurs(routine, key) : item.date === key;
}
function routineCard(item) {
  const tasks = children(item.id);
  const count = tasks.filter((x) => done(x)).length;
  return `<div class=box><div class=between style="color:${color(item)}">${icon("Routines")}${domain(item).t === 0 ? badge(domain(item)) : ""}</div>
 <button class=grow data-action="openItem(${item.id})">${esc(item.name)}<small>${item.repeat} · ${item.time || "All day"}</small><small>${count} of ${tasks.length} tasks · ${selected}</small></button>${track(item, (100 * count) / (tasks.length || 1))}</div>`;
}
function routineDetail(item) {
  return `<section class=box>${heading(item.name, "edit(5," + item.id + ")", "Edit")}
 ${item.p ? `<button class=link data-action="openItem(${item.p})">↑ ${esc(by(item.p)?.name)}</button>` : ""}
 <div class=between><p>${item.repeat} · ${item.time || "All day"} · From ${item.date}</p><input aria-label="Routine date" type=date value="${selected}" data-change="routineDay()" style="width:155px"></div>
 ${occurs(item, selected) ? "" : "<p>Routine not scheduled on this day.</p>"}</section>
 <div class=section>${heading("Routine tasks", "edit(3,0," + item.id + ")", "＋ Add task")}</div><div class=box>${list(children(item.id), row)}</div>`;
}
function openDated(id, key) {
  selected = key;
  openItem(id);
}

function scheduledItems() {
  return data.filter((a) => a.t !== 0 && !routineFor(a) && a.date);
}
function row(a) {
  if ([1, 2, 5].includes(a.t))
    return `<div class=row><button class=grow data-action="openItem(${a.id})">${esc(a.name)}<small>${types[a.t]} · ${a.time || "All day"}</small></button>${domain(a).t === 0 ? badge(domain(a)) : ""}</div>`;

  let d = domain(a),
    sub = children(a.id);
  return `<div class=row><button aria-label="Toggle completion" class="check ${done(a) ? "done" : ""}" data-action="move(${a.id},${done(a) ? 0 : 2})" ${routineFor(a) && !onDate(a, selected) ? "disabled" : ""}>${done(a) ? icon("check") : ""}</button><button class=grow data-action="edit(${a.t},${a.id})">${esc(a.name)}<small>${[page !== "Dashboard" && page !== "Calendar" && (routineFor(a)?.repeat || a.date), [routineFor(a)?.time || a.time, routineFor(a)?.end || a.end].filter(Boolean).join(" – "), by(a.p)?.name, sub.length && sub.filter(done).length + "/" + sub.length + " subtasks"].filter(Boolean).map(esc).join(" · ")}</small></button>${d.t === 0 ? badge({ ...d, color: color(a) }) : ""}</div>`;
}
const badge = (d) =>
  `<span class=tag style="--c:${color(d)}">${esc(d.name)}</span>`;
function goal(a) {
  const n = Math.round((a.count / a.target) * 100);
  return `<div class=goal style="--c:${color(a)}">
 <div class=tank style="--level:${n}%"><i></i><i></i><strong>${n}%</strong></div>
 <button class=grow data-action="go('Goal',${a.id})">${esc(a.name)}<small>${done(a) ? "Completed · " : ""}${a.count} / ${a.target} ${esc(a.unit)}</small></button>
 <button class=step aria-label="Decrease" data-action="adjust(${a.id},-1)" ${a.count ? "" : "disabled"}>−</button>
 <button class=step aria-label="Increase" data-action="adjust(${a.id},1)" ${done(a) ? "disabled" : ""}>+</button></div>`;
}
let mode = "Week";
function jump(key, next = "Day") {
  selected = key;
  mode = next;
  render();
}
function advance(n) {
  const d = day(selected);
  if (mode === "Day" || mode === "Week")
    return shiftWeek(n * (mode === "Week" ? 7 : 1));
  const date = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n * (mode === "Year" ? 12 : 1));
  d.setDate(
    Math.min(date, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()),
  );
  jump(dateKey(d), mode);
}
function calendar() {
  const d = day(selected),
    year = d.getFullYear(),
    month = d.getMonth();
  const title =
    mode === "Year"
      ? year
      : mode === "Day"
        ? d.toDateString()
        : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const items = scheduledItems().sort((a, b) =>
    (a.time || "").localeCompare(b.time || ""),
  );
  const events = (k) => items.filter((a) => onDate(a, k));
  function cell(date, mini = false) {
    const k = dateKey(date),
      arr = events(k);
    return `<div class="cell ${k === today ? "now" : ""} ${date.getMonth() !== month && !mini && mode === "Month" ? "dim" : ""}">
 <button data-action="jump('${k}')" style="--c:${arr.length ? color(arr[0]) : "transparent"}">${date.getDate()}</button>
 ${mini ? "" : arr.map((a) => `<button class=event style="--c:${color(a)}" data-action="openDated(${a.id},'${k}')">${done(a) ? "✓ " : ""}${a.time || ""} ${a.end ? "– " + a.end : ""} ${esc(a.name)}</button>`).join("") + `<button aria-label="Schedule task" data-action="schedule('${k}')">+</button>`}</div>`;
  }
  const labels = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
  function monthly(m, mini) {
    const first = new Date(year, m, 1),
      offset = (first.getDay() + 6) % 7;
    const size =
      Math.ceil((offset + new Date(year, m + 1, 0).getDate()) / 7) * 7;
    return (
      '<div class="dates ' +
      (mini ? "mini" : "") +
      '">' +
      labels.map((l) => "<b>" + (mini ? l[0] : l) + "</b>").join("") +
      Array.from({ length: size }, (_, i) => {
        const date = day(dateKey(first), i - offset);
        return mini && date.getMonth() !== m ? "<div></div>" : cell(date, mini);
      }).join("") +
      "</div>"
    );
  }
  let body;
  if (mode === "Year")
    body =
      "<div class=cards>" +
      Array.from({ length: 12 }, (_, m) => {
        const first = new Date(year, m, 1);
        return `<section><button data-action="jump('${dateKey(first)}','Month')">${first.toLocaleString("en", { month: "long" })}</button>${monthly(m, true)}</section>`;
      }).join("") +
      "</div>";
  if (mode === "Month") body = monthly(month, false);
  if (mode === "Week")
    body =
      '<div class="dates weekly">' +
      labels
        .map(
          (l, i) =>
            "<section><b>" +
            l +
            "</b>" +
            cell(day(selected, i - ((d.getDay() + 6) % 7))) +
            "</section>",
        )
        .join("") +
      "</div>";
  if (mode === "Day")
    body =
      list(events(selected), row) +
      '<button class=link data-action="edit(3)">＋ Schedule task</button>';
  return `<div class=box><div class="between controls"><button class=link data-action="googleCalendar()">Google Calendar</button><div class=line><button data-action="advance(-1)">‹</button><h2>${title}</h2><button data-action="advance(1)">›</button></div><button data-action="jump(today,mode)">Today</button><div>${["Day", "Week", "Month", "Year"].map((m) => `<button class="${m === mode ? "primary" : ""}" data-action="jump(selected,'${m}')">${m}</button>`).join("")}</div></div>${body}</div>`;
}

function project(a) {
  let arr = children(a.id).filter((x) => x.t === 3),
    n = arr.filter(done).length;
  return `<div class=box><div class=between style="color:${color(a)}">${icon("Projects")}${domain(a).t === 0 ? badge(domain(a)) : ""}</div><button class=grow style="margin-top:10px;width:100%" data-action="go('Project',${a.id})">${esc(a.name)}<small>${n} of ${arr.length} tasks complete${n && n === arr.length ? " · Completed ✓" : ""}</small></button>${track(a, (100 * n) / (arr.length || 1))}</div>`;
}

const heading = (title, action, label) =>
  `<div class=between><h2>${esc(title)}</h2><button class=link data-action="${action}">${label}</button></div>`;
function agenda(full = false) {
  let start = -(day(selected).getDay() + 6) % 7;
  let arr = tasks()
    .filter(
      (a) =>
        onDate(a, selected) &&
        (a.t === 3 || (!routineFor(a) && by(a.p)?.date !== selected)),
    )
    .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  return `<div class=box>${heading(full ? day(selected).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : selected === today ? "Today’s tasks" : day(selected).toDateString(), full ? "selected=today;render()" : "go('Tasks')", full ? "Today" : "View all →")}${full ? '<div class=between><button data-action="shiftWeek(-7)">‹ Previous</button><button data-action="shiftWeek(7)">Next ›</button></div>' : ""}<div class=week>${Array.from(
    { length: 7 },
    (_, i) => {
      let d = day(selected, start + i);
      return `<button class="${dateKey(d) === selected ? "active" : ""}" data-action="pick('${dateKey(d)}')">${d.toLocaleDateString("en-US", { weekday: "short" })}<b>${d.getDate()}</b></button>`;
    },
  ).join(
    "",
  )}</div>${list(arr, row)}<button class=link data-action="edit(3)">＋ Add task</button></div>`;
}
function shiftWeek(n) {
  selected = dateKey(day(selected, n));
  render();
}
function render() {
  if (workspace) document.body.classList.remove("entry");
  if (!workspace) return;
  applyTheme(readProfile(workspace.profile));
  let f = by(focusId),
    pool = f ? desc(f.id) : data,
    of = (t) => pool.filter((a) => a.t === t);
  $("aside").innerHTML =
    `<div class=logo>${mark}Sanity</div>${["Dashboard", "Tasks", "Goals", "Projects", "Routines", "Calendar", "Kanban", "Graph"].map((k) => `<button class="${page === k ? "on" : ""}" data-action="go('${k}')">${icon(k)}${k === "Graph" ? "Graph view" : k}</button>`).join("")}<div class=label>Life domains<button aria-label="New domain" data-action="edit(0)">${icon("plus")}</button></div>${data
      .filter((a) => !a.t)
      .map(
        (a) =>
          `<button class="${f === a ? "on" : ""}" data-action="go('Domain',${a.id})"><i class=dot style="--c:${color(a)}"></i>${esc(a.name)}</button>`,
      )
      .join(
        "",
      )}<div style="min-height:25px"></div><div class=profile><button class="avatar" aria-label="Profile and appearance" title="Profile and appearance" data-action="profileSettings()">${avatar(readProfile(workspace.profile).photo)}</button>Workspace<button aria-label="Workspace settings" data-action="settings()">•••</button></div>`;
  $("header").innerHTML =
    `<div class=line><button class=mobile data-action="menu()">${icon("menu")}</button><b>${page === "Dashboard" ? "Dashboard" : page === "Graph" ? "Graph view" : page}</b></div><div class=line><button aria-label="Search" data-action="search()">${icon("search")}</button><button class=primary data-action="edit(${page === "Goals" ? 1 : page === "Projects" ? 2 : page === "Routines" ? 5 : 3},0,focusId)">${icon("plus")} New item</button></div>`;
  let projects = "<div class=cards>" + list(of(2), project) + "</div>",
    goals = list(of(1), goal),
    rows = list(of(3), row),
    routines = "<div class=cards>" + list(of(5), routineCard) + "</div>";
  if (page === "Dashboard") {
    let arr = tasks().filter(
      (a) => a.t === 3 && onDate(a, today) && checkStatus(a, today) !== 2,
    );
    view.innerHTML = `<section class=hero>${art()}<div><span class=date>${day(today).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</span><h1>Welcome back!</h1><p>You have <b>${arr.length} task${arr.length === 1 ? "" : "s"}</b> left for today.</p></div></section><div class=grid>${agenda()}<div class=box>${heading("Goal progress", "go('Goals')", "View all →")}${list(
      of(1)
        .sort((a, b) => done(a) - done(b))
        .slice(0, 4),
      goal,
    )}</div></div><div class=section>${heading("Projects", "go('Projects')", "View all →")}</div>${projects}`;
  } else if (f?.t === 5) view.innerHTML = routineDetail(f);
  else if (page === "Routines") view.innerHTML = routines;
  else if (f) {
    view.innerHTML =
      `<div class=box>${heading(f.name, "edit(" + f.t + "," + f.id + ")", "Edit")}${f.p ? `<button class=link data-action="openItem(${f.p})">↑ ${esc(by(f.p).name)}</button>` : ""}${f.t === 1 ? goal(f) : ""}</div>` +
      [1, 2, 5, 3]
        .map((i) => {
          const k = types[i] + "s";
          return canLink(i, f.t)
            ? `<div class=section>${heading(k, "edit(" + i + ",0,focusId)", "＋ Add")}</div>${i === 5 ? routines : i === 2 ? projects : "<div class=box>" + (i === 1 ? goals : rows) + "</div>"}`
            : "";
        })
        .join("");
  } else if (page === "Graph") graph();
  else if (page === "Kanban")
    view.innerHTML =
      "<div class=cards>" +
      statuses
        .map(
          (s, i) =>
            `<section class=board data-column="${i}"><h2>${s}</h2>${list(
              of(3).filter((a) => checkStatus(a) === i),
              (a) =>
                `<div class=box draggable=true data-task="${a.id}">${domain(a).t === 0 ? badge(domain(a)) : ""}${row(a).replace(badge(domain(a)), "")}<select aria-label="Move task" data-change="move(${a.id},this.value)">${options(statuses, i)}</select></div>`,
            )}</section>`,
        )
        .join("") +
      "</div>";
  else
    view.innerHTML =
      page === "Calendar"
        ? calendar()
        : page === "Projects"
          ? projects
          : "<div class=box>" + (page === "Goals" ? goals : rows) + "</div>";
}
function options(arr, v) {
  return arr
    .map(
      (s, i) =>
        `<option value="${i}" ${i === v ? "selected" : ""}>${s}</option>`,
    )
    .join("");
}
function show(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
}
function openItem(id) {
  let a = by(id);
  if (a.t < 3 || a.t === 5) go(types[a.t], id);
  else edit(a.t, id);
}
function edit(t, id = 0, p = 0, seed = {}) {
  let a = by(id) || {
      p,
      date: t === 1 || t === 2 ? "" : selected,
      status: 0,
      ...seed,
    },
    parents = data.filter((b) => canLink(t, b.t));
  show(`<form>${heading(id ? "Edit " + types[t] : "Create new", "closeDialog()", "✕")}${id ? "" : `<label>Type<select data-change="edit(+this.value,0,${p})">${options(types, t)}</select></label>`}<label>Name<input required maxlength=100 name=title value="${esc(a.name)}" autofocus></label>
${t ? `<label>Linked to<select name=parent required>${t === 4 ? '<option value="">Choose a task</option>' : "<option value=0>None</option>"}${parents.map((b) => `<option value="${b.id}" ${b.id === a.p ? "selected" : ""}>${types[b.t]} · ${esc(b.name)}${b.p && domain(b).t === 0 ? " · " + esc(domain(b).name) : ""}</option>`).join("")}</select></label>` : `<label>Color<input style="height:48px" type=color name=color value="${a.color || colors[0]}"></label>`}
${t === 1 || t === 2 ? `<label>Custom color<select name=shade><option value="">Inherit</option>${[...new Set([a.color, ...colors].filter(Boolean))].map((c) => `<option ${a.color === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>` : ""}${t === 1 ? `<div class=line><label>Current<input type=number min=0 required name=count value="${a.count || 0}"></label><label>Target<input type=number min=1 required name=target value="${a.target || 10}"></label></div><label>Unit<input name=unit maxlength=32 placeholder="books, sessions…" value="${esc(a.unit)}"></label>` : ""}
${t === 5 ? `<label>Repeat<select name=repeat>${periods.map((x) => `<option ${a.repeat === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>` : ""}${t > 0 ? `<div id="scheduleFields" class=line><label>${t === 5 ? "Starts" : "Date"}<input type=date name=date ${t === 5 ? "required" : ""} value="${esc(a.date)}"></label><label>Start<input type=time name=time value="${esc(a.time)}"></label><label>End<input type=time name=end value="${esc(a.end)}"></label></div>` : ""}${t === 3 || t === 4 ? `<label>Status<select name=status>${options(statuses, checkStatus({ ...a, t }))}</select></label>` : ""}
<div class=between>${id ? `<button type=button class=danger data-action="removeItem(${id})">Delete</button>` : "<span></span>"}<button class=primary>Save ${types[t].toLowerCase()}</button></div></form>${id && t === 3 ? `<div class=section>${heading("Subtasks", "edit(4,0," + id + ")", "＋ Add")}</div>${children(id).map(row).join("")}` : ""}${t === 4 && a.p ? `<button data-action="openItem(${a.p})">↑ Parent task</button>` : ""}`);
  modal.querySelector("form button").type = "button";
  const parentField = $("form [name=parent]");
  if (t === 3 || t === 4) {
    const updateSchedule = () => {
      const routine = routineFor({ p: +parentField.value, t });
      $("#scheduleFields").style.display = routine ? "none" : "";
    };
    parentField.onchange = updateSchedule;
    updateSchedule();
  }
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let v = Object.fromEntries(new FormData(e.target));
    if (!v.title.trim()) return alert("Enter a name.");
    if (
      t === 1 &&
      (!Number.isSafeInteger(+v.count) ||
        !Number.isSafeInteger(+v.target) ||
        +v.count > +v.target)
    )
      return alert("Current progress exceeds the target.");
    if (v.end && (!v.time || v.end <= v.time))
      return alert("Choose an end after the start.");
    Object.assign(a, {
      name: v.title.trim(),
      id: id || newId(),
      t,
      p: +v.parent || 0,
    });
    if (t === 1 || t === 2) a.color = v.shade;
    if (!t) Object.assign(a, { color: v.color, symbol: a.symbol || "Goals" });
    if (t === 1)
      Object.assign(a, { count: +v.count, target: +v.target, unit: v.unit });
    if (t > 0)
      Object.assign(
        a,
        routineFor(a)
          ? { date: "", time: "", end: "" }
          : { date: v.date, time: v.time, end: v.end },
      );
    if (t === 5) a.repeat = v.repeat;
    if (!id) data.push(a);
    if (t === 3 || t === 4) {
      a.status ??= 0;
      move(a.id, v.status);
    } else save();
    if (t === 4) openItem(a.p);
    else if (!id && (t < 3 || t === 5)) openItem(a.id);
    else if (
      !id &&
      t === 3 &&
      ![
        "Dashboard",
        "Tasks",
        "Kanban",
        "Calendar",
        "Project",
        "Goal",
        "Domain",
        "Routine",
      ].includes(page)
    )
      go("Tasks");
  };
}
function removeItem(id) {
  let ids = [id, ...desc(id).map((b) => b.id)];
  if (confirm("Delete this item and " + (ids.length - 1) + " linked items?")) {
    data = data.filter((a) => !ids.includes(a.id));
    go("Dashboard");
    save();
  }
}
function search() {
  show(
    heading("Search", "closeDialog()", "✕") +
      '<input placeholder="Find anything…" autofocus><div id=results></div>',
  );
  $("dialog input").oninput = (e) =>
    ($("#results").innerHTML = list(
      data.filter((a) =>
        a.name.toLowerCase().includes(e.target.value.toLowerCase()),
      ),
      (a) =>
        `<div><button data-action="openItem(${a.id})">${types[a.t]} · ${esc(a.name)}</button></div>`,
    ));
  $("dialog input").dispatchEvent(new Event("input"));
}
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const palette = {
  Violet: "#7055e8",
  Blue: "#2366da",
  Sky: "#0284c7",
  Teal: "#008577",
  Green: "#268042",
  Amber: "#cc7500",
  Coral: "#dc4940",
  Rose: "#c93575",
};
function readProfile(value) {
  const mode = ["system", "light", "dark"].includes(value?.mode)
    ? value.mode
    : "system";
  const accent =
    typeof value?.accent === "string" && /^#[a-f0-9]{6}$/i.test(value.accent)
      ? value.accent
      : palette.Violet;
  const photo =
    typeof value?.photo === "string" &&
    value.photo.length < 95000 &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.photo)
      ? value.photo
      : "";
  return { mode, accent, photo };
}
function applyTheme({ mode, accent }) {
  const root = document.documentElement;
  const dark = mode === "dark" || (mode === "system" && systemTheme.matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.style.setProperty("--accent", accent);
  const linear = accent
    .slice(1)
    .match(/../g)
    .map((hex) => {
      const channel = parseInt(hex, 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  const luminance =
    linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  root.style.setProperty("--on-accent", luminance > 0.18 ? "#000" : "white");
  const blend = dark
    ? luminance < 0.32
      ? 55
      : 85
    : luminance > 0.17
      ? 48
      : 90;
  root.style.setProperty(
    "--accent-text",
    "color-mix(in srgb, " +
      accent +
      " " +
      blend +
      "%, " +
      (dark ? "white" : "black") +
      ")",
  );
}
function avatar(photo) {
  return photo ? `<img alt="" src="${photo}">` : "S";
}
async function squarePhoto(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12582912)
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    const photo = canvas.toDataURL("image/jpeg", 0.82);
    if (!readProfile({ photo }).photo) throw Error();
    return photo;
  } finally {
    image.close();
  }
}
function profileSettings() {
  const draft = readProfile(workspace.profile);
  show(`<section id="preferences">
 <div class="between"><h2>Profile & appearance</h2><button aria-label="Close" data-action="closeDialog()">✕</button></div>
 <div class="line portrait"><div class="avatar"></div>
 <div><button id="choosePhoto">Choose photo</button><button id="removePhoto" class="danger">Remove</button>
 <input type="file" hidden accept="image/jpeg,image/png,image/webp">
 <small role="status">JPG, PNG or WebP · Up to 12 MB</small></div></div>
 <fieldset><legend>Appearance</legend><div class="modes">${["System", "Light", "Dark"].map((label) => `<button data-mode="${label.toLowerCase()}">${label}</button>`).join("")}</div></fieldset>
 <fieldset><legend>Accent color</legend>
 <div class="swatches">${Object.entries(palette)
   .map(
     ([label, color]) =>
       `<button aria-label="${label}" title="${label}" data-color="${color}" style="--swatch:${color}"></button>`,
   )
   .join("")}</div>
 <label class="line">Custom color <input type="color" aria-label="Custom color"><output></output></label></fieldset>
 <div class="between"><button data-action="closeDialog()">Cancel</button><button class="primary" id="saveProfile">Save changes</button></div></section>`);
  const panel = $("#preferences");
  const file = panel.querySelector("[type=file]");
  const picker = panel.querySelector("[type=color]");
  const submit = $("#saveProfile");
  function preview() {
    applyTheme(draft);
    panel.querySelector(".avatar").innerHTML = avatar(draft.photo);
    panel.querySelector("#removePhoto").hidden = !draft.photo;
    picker.value = draft.accent;
    panel.querySelector("output").textContent = draft.accent.toUpperCase();
    for (const button of panel.querySelectorAll("[data-mode],[data-color]")) {
      button.setAttribute(
        "aria-pressed",
        String(
          button.dataset.mode === draft.mode ||
            button.dataset.color === draft.accent,
        ),
      );
    }
  }
  panel.onclick = (e) => {
    const { mode, color } = e.target.dataset;
    if (mode) draft.mode = mode;
    if (color) draft.accent = color;
    if (mode || color) preview();
  };
  picker.oninput = () => {
    draft.accent = picker.value;
    preview();
  };
  $("#choosePhoto").onclick = () => file.click();
  $("#removePhoto").onclick = () => {
    draft.photo = "";
    panel.querySelector("small").textContent = "JPG, PNG or WebP · Up to 12 MB";
    preview();
  };
  file.onchange = async () => {
    if (!file.files.length) return;
    const message = panel.querySelector("small");
    submit.disabled = true;
    panel.querySelector("#choosePhoto").disabled = true;
    panel.querySelector("#removePhoto").disabled = true;
    try {
      draft.photo = await squarePhoto(file.files[0]);
      message.textContent = "Photo ready to save";
      if (panel.isConnected && modal.open) preview();
    } catch {
      message.textContent = "Choose a JPG, PNG or WebP up to 12 MB.";
    } finally {
      file.value = "";
      submit.disabled = false;
      panel.querySelector("#choosePhoto").disabled = false;
      panel.querySelector("#removePhoto").disabled = false;
    }
  };
  submit.onclick = () => {
    if (!workspace || stopped) return;
    modal.close();
    persist({ ...draft });
    render();
  };
  const changed = () => applyTheme(draft);
  systemTheme.addEventListener("change", changed);
  modal.addEventListener(
    "close",
    () => {
      systemTheme.removeEventListener("change", changed);
      if (workspace) applyTheme(readProfile(workspace.profile));
    },
    { once: true },
  );
  preview();
}
systemTheme.addEventListener("change", () => {
  if (workspace) applyTheme(readProfile(workspace.profile));
});

let calendarToken;
const eventsURL =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const calendarIntent = "sanity-calendar-connect";
async function calendarRequest(path, options = {}) {
  const response = await fetch(eventsURL + path, {
    ...options,
    cache: "no-store",
    redirect: "error",
    headers: {
      ...options.headers,
      Authorization: "Bearer " + calendarToken,
      "Content-Type": "application/json",
    },
  });
  if (response.status === 401 || response.status === 403) {
    calendarToken = null;
    throw Error(
      "Reconnect Google Calendar and grant event access. Check Calendar API setup.",
    );
  }
  if (response.status === 409)
    throw Error("Already on Google Calendar. Refresh the list to update it.");
  if (response.status === 412)
    throw Error("This event changed. Refresh before updating it.");
  if (!response.ok)
    throw Error("Calendar request failed. Refresh and try again.");
  return response.json();
}
function eventBody(task) {
  const next = dateKey(day(task.date, 1));
  if (!task.time)
    return {
      summary: task.name,
      start: { date: task.date },
      end: { date: next },
    };
  const start = new Date(task.date + "T" + task.time);
  const end = task.end
    ? new Date(task.date + "T" + task.end)
    : new Date(+start + 3600000);
  return {
    summary: task.name,
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
  };
}
function googleCalendar() {
  const connected = !!calendarToken;
  show(
    heading("Google Calendar", "closeDialog()", "✕") +
      `<section id="google">
 <p>${connected ? "Primary calendar · 31 days from " + selected : "Connect the Google account you use for Sanity. Choose events to copy into Sanity or send scheduled tasks to your primary calendar."}</p>
 <button class="primary" id="connectCalendar">${connected ? "Refresh" : "Connect Google Calendar"}</button>
 ${connected ? '<button id="disconnect">Disconnect</button>' : ""}
 <p role="status"></p><div id="calendarList"></div></section>`,
  );
  const panel = $("#google"),
    list = $("#calendarList"),
    message = $("#google p[role]");
  const button = $("#connectCalendar");
  const live = () => panel.isConnected && modal.open && workspace && !stopped;
  if (!connected) {
    button.onclick = async () => {
      if (!navigator.onLine || busy || workspace.dirty) {
        message.textContent = "Sync your changes before connecting.";
        return;
      }
      sessionStorage.setItem(
        calendarIntent,
        JSON.stringify({ owner, selected, at: Date.now() }),
      );
      const { error } = await auth.signInWithOAuth({
        provider: "google",
        options: {
          scopes: "https://www.googleapis.com/auth/calendar.events.owned",
          redirectTo: location.origin + "/Sanity/",
          queryParams: { prompt: "consent" },
        },
      });
      if (error) message.textContent = "Could not start Google authorization.";
    };
    return;
  }
  $("#disconnect").onclick = () => {
    calendarToken = null;
    googleCalendar();
  };
  function add(title, label, action) {
    const line = document.createElement("div");
    line.className = "between";
    const text = document.createElement("span");
    text.textContent = title;
    const option = document.createElement("button");
    option.className = "link";
    option.textContent = label;
    option.onclick = async () => {
      option.disabled = true;
      try {
        await action();
        option.textContent = "Done";
      } catch (error) {
        message.textContent = error.message;
        option.disabled = false;
      }
    };
    line.append(text, option);
    list.append(line);
  }
  async function refresh() {
    button.disabled = true;
    list.replaceChildren();
    message.textContent = "Loading events…";
    const end = dateKey(day(selected, 31));
    const params = new URLSearchParams({
      timeMin: new Date(selected + "T00:00").toISOString(),
      timeMax: new Date(end + "T00:00").toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      fields: "items(id,recurringEventId,summary,start,end,etag),nextPageToken",
    });
    try {
      const events = [];
      do {
        const result = await calendarRequest("?" + params);
        if (!live()) return;
        events.push(...(result.items || []));
        if (!result.nextPageToken) break;
        params.set("pageToken", result.nextPageToken);
      } while (true);
      message.textContent =
        "Choose a type and parent before importing. Timed exports default to one hour.";
      const scheduled = scheduledItems()
        .filter((x) => x.date < end && (x.date >= selected || x.t === 5))
        .sort((a, b) => a.date.localeCompare(b.date));
      const eventId = (t) =>
        "5a" + owner.replaceAll("-", "") + t.id.toString(16);
      list.innerHTML = `<h3>Google events</h3><label>Import as<select id="importType"><option value="3">Task</option><option value="5">Routine</option><option value="2">Project</option><option value="1">Goal</option></select></label><label>Life domain or parent<select id="destination"></select></label>`;
      const choose = () => {
        const type = +$("#importType").value;
        $("#destination").innerHTML =
          "<option value=0>Unassigned</option>" +
          data
            .filter((x) => canLink(type, x.t))
            .map(
              (x) =>
                `<option value="${x.id}">${types[x.t]} · ${esc(x.name)}${x.p && domain(x).t === 0 ? " · " + esc(domain(x).name) : ""}</option>`,
            )
            .join("");
      };
      $("#importType").onchange = choose;
      choose();
      for (const event of events) {
        if (
          scheduled.some(
            (task) => eventId(task) === (event.recurringEventId || event.id),
          )
        )
          continue;
        const start = event.start.dateTime
          ? new Date(event.start.dateTime)
          : null;
        const date = start ? dateKey(start) : event.start.date;
        const time = start ? start.toTimeString().slice(0, 5) : "";
        const finish = event.end?.dateTime
          ? new Date(event.end.dateTime)
          : null;
        const until =
          finish && dateKey(finish) === date
            ? finish.toTimeString().slice(0, 5)
            : "";
        const name = (event.summary || "Busy").trim().slice(0, 100) || "Busy";
        if (
          scheduled.some(
            (task) =>
              task.name === name && task.date === date && task.time === time,
          )
        )
          continue;
        add(date + " " + time + " · " + name, "Import", () => {
          if (!live()) return;
          const type = +$("#importType").value,
            parent = +$("#destination").value;
          if (type !== 3)
            return edit(type, 0, parent, {
              name,
              date,
              time,
              end: until > time ? until : "",
            });
          data.push({
            id: newId(),
            t: 3,
            p: parent,
            name,
            date,
            time,
            end: until > time ? until : "",
            status: 0,
          });
          save();
        });
      }
      if (!list.querySelector("button"))
        list.insertAdjacentHTML(
          "beforeend",
          "<p>No new events in this range.</p>",
        );
      list.insertAdjacentHTML("beforeend", "<h3>Scheduled in Sanity</h3>");
      if (!scheduled.length)
        list.insertAdjacentHTML(
          "beforeend",
          "<p>No items scheduled in this range.</p>",
        );
      for (const task of scheduled) {
        const id = eventId(task);
        const existing = events.find(
          (x) => (x.recurringEventId || x.id) === id,
        );
        add(
          task.date +
            " " +
            (task.time || "") +
            " · " +
            task.name +
            " · " +
            types[task.t] +
            (domain(task).t === 0 ? " · " + domain(task).name : ""),
          existing ? "Update Google" : "Send to Google",
          async () => {
            const body = eventBody(task);
            body.extendedProperties = {
              private: {
                sanityType: types[task.t],
                sanityDomain: domain(task).t === 0 ? domain(task).name : "",
              },
            };
            if (task.t === 5) {
              if (task.repeat === "Weekdays" && !occurs(task, task.date)) {
                const firstWeekday = dateKey(
                  day(task.date, day(task.date).getDay() === 6 ? 2 : 1),
                );
                Object.assign(body, eventBody({ ...task, date: firstWeekday }));
              }
              const rules = {
                Daily: "DAILY",
                Weekly: "WEEKLY",
                Monthly:
                  "MONTHLY;BYMONTHDAY=" +
                  day(task.date).getDate() +
                  ",-1;BYSETPOS=1",
                Weekdays: "WEEKLY;BYDAY=MO,TU,WE,TH,FR",
              };
              body.recurrence = ["RRULE:FREQ=" + rules[task.repeat]];
              if (task.time)
                body.start.timeZone = body.end.timeZone =
                  Intl.DateTimeFormat().resolvedOptions().timeZone;
            }
            if (existing) {
              if (
                !confirm(
                  "Replace the Google event title and time? Routine changes apply to the entire series.",
                )
              )
                throw Error("Update cancelled.");
              await calendarRequest("/" + id, {
                method: "PATCH",
                headers: {
                  "If-Match": existing.recurringEventId
                    ? (await calendarRequest("/" + id)).etag
                    : existing.etag,
                },
                body: JSON.stringify(body),
              });
            } else
              await calendarRequest("", {
                method: "POST",
                body: JSON.stringify({ ...body, id }),
              });
          },
        );
      }
    } catch (error) {
      message.textContent = error.message;
      if (!calendarToken) {
        button.textContent = "Reconnect";
        button.onclick = googleCalendar;
      }
    } finally {
      button.disabled = false;
    }
  }
  button.onclick = refresh;
  refresh();
}

function settings() {
  show(
    heading("Workspace", "closeDialog()", "✕") +
      '<p>Changes sync to your account.</p><button data-action="tour()">Replay tour</button><button data-action="googleCalendar()">Google Calendar</button><button data-action="profileSettings()">Profile & appearance</button><button data-action="backup()">Export JSON</button><button data-action="importFile()">Import JSON</button><button data-action="logout()">Sign out</button><br><button class=danger data-action="clearAll()">Clear workspace</button>',
  );
}
function clearAll() {
  if (confirm("Permanently erase ALL items, including your edits?")) {
    data = [];
    go("Dashboard");
    save();
  }
}

function graph() {
  let nodes = "",
    edges = "",
    weight = (a) =>
      Math.max(
        1,
        children(a.id).reduce((n, b) => n + weight(b), 0),
      );
  function branch(a, l, r, depth, x, y) {
    let theta = (l + r) / 2,
      X = Math.cos(theta) * depth * 158,
      Y = Math.sin(theta) * depth * 135,
      c = depth ? color(a) : "#292941",
      radius = depth ? 17 - a.t * 2 : 25;
    if (depth)
      edges += `<path stroke="${c}" opacity=".46" stroke-width="2" d="M${x} ${y}L${X} ${Y}"/>`;
    nodes += `<g data-id="${a.id}" transform="translate(${X} ${Y})" data-action="${depth ? "openItem(" + a.id + ")" : "go('Dashboard')"}"><title>${esc(a.name)}</title><circle r="${radius}" fill="${c}"/><text text-anchor="middle" y="${radius + 19}" font-size="14" font-weight="600" stroke="white" stroke-width="5" paint-order="stroke">${esc(a.name.length > 20 ? a.name.slice(0, 18) + "…" : a.name)}</text></g>`;
    let left = l;
    for (let b of children(a.id)) {
      let right = left + ((r - l) * weight(b)) / weight(a);
      branch(b, left, right, depth + 1, X, Y);
      left = right;
    }
  }
  branch({ id: 0, name: "Dashboard" }, -Math.PI / 2, 1.5 * Math.PI, 0, 0, 0);
  view.innerHTML = `<div class=box><div class=between><p>Drag to pan · Select a node to open</p><div class=line><button id=out>−</button><button id=fit>Fit</button><button id=zoom>+</button></div></div><svg class=graph><g>${edges}${nodes}</g></svg></div>`;
  let svg = $(".graph"),
    b = svg.firstChild.getBBox(),
    x,
    y,
    w,
    h,
    start;
  function draw() {
    svg.setAttribute("viewBox", [x, y, w, h].join(" "));
  }
  function zoom(k) {
    x += (w * (1 - k)) / 2;
    y += (h * (1 - k)) / 2;
    w *= k;
    h *= k;
    draw();
  }
  $("#fit").onclick = () => {
    x = b.x - 30;
    y = b.y - 30;
    w = b.width + 60;
    h = b.height + 60;
    draw();
  };
  $("#fit").click();
  $("#zoom").onclick = () => zoom(0.75);
  $("#out").onclick = () => zoom(1.3);
  svg.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY > 0 ? 1.12 : 0.89);
  };
  svg.onpointerdown = (e) => {
    if (e.target.closest("[data-id]")) return;
    svg.setPointerCapture(e.pointerId);
    start = [e.clientX, e.clientY, x, y];
  };
  svg.onpointermove = (e) => {
    if (!start) return;
    let k = Math.max(w / svg.clientWidth, h / svg.clientHeight);
    x = start[2] - (e.clientX - start[0]) * k;
    y = start[3] - (e.clientY - start[1]) * k;
    draw();
  };
  svg.onlostpointercapture = () => (start = null);
}
import { createClient } from "@supabase/supabase-js";
import { validate, decision } from "./model.js";
const api = "https://dhpxhsxaabbxfdboinjj.supabase.co";
// Keep the Supabase session and verifier. Google API tokens are unnecessary.
const sessionStorageAdapter = {
  getItem: (key) => localStorage.getItem(key),
  removeItem: (key) => localStorage.removeItem(key),
  setItem(key, value) {
    if (key === "sanity-auth-v1") {
      const session = JSON.parse(value);
      delete session.provider_token;
      delete session.provider_refresh_token;
      value = JSON.stringify(session);
    }
    localStorage.setItem(key, value);
  },
};
const client = createClient(
  api,
  "sb_publishable_xEAkXY9nYvlra61phhbUNQ_nt7T9-8S",
  {
    auth: {
      storage: sessionStorageAdapter,
      flowType: "pkce",
      detectSessionInUrl: false,
      storageKey: "sanity-auth-v1",
    },
  },
);
const auth = client.auth;
let workspace,
  owner,
  key,
  busy = false,
  stopped = false,
  expires = 0;
const status = document.createElement("button");
status.className = "sync-status";
status.onclick = () => sync();
function note(message) {
  status.textContent = message;
}
function newId() {
  let id;
  do {
    id = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (!id || by(id));
  return id;
}
function download(items) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(items)], { type: "application/json" }),
  );
  a.download = "sanity-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function backup() {
  download(data);
}
function restore(items) {
  validate(items);
  if (
    !confirm(
      "Import " +
        items.length +
        " items? This replaces the workspace on all devices. Your current list will download first.",
    )
  )
    return;
  if (data.length) backup();
  data = items;
  save();
  go("Dashboard");
}
function importFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json";
  input.onchange = async () => {
    try {
      if (input.files[0].size > 1500000) throw Error();
      restore(JSON.parse(await input.files[0].text()));
    } catch {
      alert("Choose a valid Sanity JSON backup.");
    }
  };
  input.click();
}
function store(next) {
  validate(next.items);
  localStorage.setItem(key, JSON.stringify(next));
  workspace = next;
}
function persist(profile = workspace?.profile) {
  if (!workspace || stopped) return;
  try {
    store({
      ...workspace,
      profile,
      items: structuredClone(data),
      dirty: true,
      change: crypto.randomUUID(),
    });
    note("Saved locally · Sync pending");
    sync();
  } catch {
    data = structuredClone(workspace.items);
    alert(
      "Could not save. Check storage space and field values. Your last change was reverted.",
    );
  }
}
const mark = `<svg class="mark" viewBox="0 0 96 96" aria-hidden="true" fill="none" stroke-width="10" stroke-linecap="round">
<path pathLength="1" stroke="#66f3cc" d="M33 16 C7 31 13 39 24 48 S41 65 15 80"/>
<path pathLength="1" stroke="#bcfff3" d="M57 16 C31 31 37 39 48 48 S65 65 39 80"/>
<path pathLength="1" stroke="#37bede" d="M81 16 C55 31 61 39 72 48 S89 65 63 80"/>
</svg>`;
const googleIcon = `<svg viewBox="0 0 24 24" aria-hidden="true">
<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"/>
<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
<path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9Z"/>
<path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z"/></svg>`;
const waves = Array.from(
  { length: 36 },
  (_, i) =>
    `<path d="M-10 ${380 + i * 7} C370 ${-230 + i * 13} 735 ${860 - i * 9} 1210 ${250 + i * 9}"/>`,
).join("");
function entry(message, loading = false) {
  document.body.classList.add("entry");
  view.innerHTML = `<svg aria-hidden="true" class="currents" viewBox="0 0 1200 800" preserveAspectRatio="none" stroke="#7fffe9" stroke-opacity=".23" stroke-width=".8" fill="none">${waves}</svg>
 <section class="welcome ${loading ? "loading" : ""}">${mark}<h1>Sanity</h1><p role="status"></p>${loading ? "" : "<button>Reload</button>"}</section>`;
  $("article p").textContent = message;
}

function lock(message) {
  delete document.documentElement.dataset.theme;
  calendarToken = null;
  stopped = true;
  workspace = null;
  data = [];
  modal.close();
  modal.replaceChildren();
  document.body.classList.remove("open");
  $("aside").replaceChildren();
  $("header").replaceChildren();
  status.remove();
  entry(message);
  $("article button").onclick = () => location.reload();
}
async function logout() {
  if (
    workspace?.dirty &&
    !confirm(
      "Unsynced edits will be removed from this device. Download a copy and sign out?",
    )
  )
    return;
  if (workspace?.dirty) backup();
  lock("Signing out…");
  if (key) localStorage.removeItem(key);
  try {
    await auth.signOut({ scope: "local" });
  } finally {
    localStorage.removeItem("sanity-auth-v1");
    localStorage.removeItem("sanity-auth-v1-code-verifier");
    location.replace("/Sanity/");
  }
}
function gate(message) {
  lock(message);
  const button = $("article button");
  button.innerHTML = googleIcon + "Continue with Google";
  button.onclick = async () => {
    entry("Connecting to Google…", true);
    try {
      const { error } = await auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: location.origin + "/Sanity/",
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      gate("Sign-in failed. Please try again.");
    }
  };
}
function denied() {
  if (
    workspace?.dirty &&
    confirm("Access denied. Export pending local edits before locking?")
  )
    backup();
  localStorage.removeItem(key);
  lock("Workspace unavailable. Sign in with a verified Google account.");
  $("article button").textContent = "Sign out";
  $("article button").onclick = logout;
}
function applyRemote(remote) {
  store({
    revision: remote.revision,
    items: remote.items,
    profile: readProfile(remote.profile),
    dirty: false,
  });
  data = structuredClone(remote.items);
  if (!by(focusId)) {
    focusId = 0;
    if (["Goal", "Domain", "Project", "Routine"].includes(page))
      page = "Dashboard";
  }
  render();
}
async function sync() {
  if (busy || stopped || !owner || !navigator.onLine || modal.open) return;
  busy = true;
  try {
    const { data: sessionData, error: sessionError } = await auth.getSession();
    if (sessionError || sessionData.session?.user.id !== owner)
      return lock("Session changed. Reload to continue.");
    const table = () => client.from("sanity_workspaces");
    const fetchWorkspace = () =>
      table().select("*").eq("owner_id", owner).maybeSingle();
    let result = await fetchWorkspace();
    if (!result.error && !result.data && !stopped) {
      const created = await client.rpc("ensure_sanity_workspace");
      if (created.status === 403) return denied();
      if (created.error) throw created.error;
      result = await fetchWorkspace();
    }
    if (stopped || modal.open) return;
    if ([401, 403].includes(result.status) || (!result.error && !result.data))
      return denied();
    if (result.error) throw result.error;
    const remote = result.data;
    validate(remote.items);
    if (!workspace || !workspace.dirty) {
      if (workspace?.revision !== remote.revision) applyRemote(remote);
    } else {
      const action = decision(workspace, remote);
      if (action === "conflict") {
        note("Conflict · Tap to resolve");
        if (
          !confirm(
            "Both devices changed. Download both versions now to choose one? Cancel keeps edits pending.",
          )
        )
          return;
        download(workspace.items);
        download(remote.items);
        if (
          confirm(
            "Use cloud version (" +
              remote.items.length +
              " items)? Cancel to review the local option.",
          )
        )
          applyRemote(remote);
        else if (
          confirm(
            "Replace cloud with local version (" +
              workspace.items.length +
              " items)?",
          )
        )
          store({ ...workspace, revision: remote.revision });
        else return;
      }
      if (action === "ack") applyRemote(remote);
      if (workspace.dirty) {
        const sent = workspace;
        const update = await table()
          .update({
            items: sent.items,
            ...(sent.profile &&
            Object.hasOwn(remote, "profile") &&
            JSON.stringify(readProfile(remote.profile)) !==
              JSON.stringify(sent.profile)
              ? { profile: sent.profile }
              : {}),
            revision: sent.revision + 1,
            change_id: sent.change,
          })
          .eq("owner_id", owner)
          .eq("revision", sent.revision)
          .select("revision")
          .maybeSingle();
        if (stopped) return;
        if (update.error || !update.data) throw Error();
        store({
          ...workspace,
          revision: update.data.revision,
          dirty: sent.change !== workspace.change,
        });
      }
    }
    note(workspace.dirty ? "Sync pending" : "Synced");
  } catch {
    if (stopped) return;
    note("Sync failed · Retry");
    if (!workspace) {
      lock(
        "Unable to load workspace. Check your connection and database setup.",
      );
      const out = document.createElement("button");
      out.textContent = "Sign out";
      out.onclick = logout;
      $(".welcome").append(out);
    }
  } finally {
    busy = false;
  }
}
async function start() {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  history.replaceState(null, "", "/Sanity/");
  if (code) {
    const { data: exchange, error } = await auth.exchangeCodeForSession(code);
    const intent = sessionStorage.getItem(calendarIntent);
    sessionStorage.removeItem(calendarIntent);
    if (intent && exchange?.session) {
      const request = JSON.parse(intent);
      if (
        request.owner === exchange.session.user.id &&
        Date.now() - request.at < 600000
      ) {
        calendarToken = exchange.session.provider_token;
        if (/^\d{4}-\d\d-\d\d$/.test(request.selected))
          selected = request.selected;
      }
    }
    if (error) return gate("Sign-in expired. Retry in this browser.");
  }
  const {
    data: { session },
  } = await auth.getSession();
  if (!session)
    return gate("Your tasks, goals, and calendar in one private workspace.");
  owner = session.user.id;
  expires = session.expires_at;
  key = "sanity-workspace-v1:" + owner;
  auth.onAuthStateChange((event, next) => {
    if (stopped) return;
    if (!next || next.user.id !== owner)
      lock("Session ended. Reload to sign in.");
    else expires = next.expires_at;
  });
  const raw = localStorage.getItem(key);
  if (raw) {
    workspace = JSON.parse(raw);
    validate(workspace.items);
    data = structuredClone(workspace.items);
  }
  document.body.append(status);
  if (navigator.onLine) await sync();
  else if (!workspace || expires <= Date.now() / 1000)
    return lock("Connect to verify your session.");
  if (stopped) return;
  render();
  if (!calendarToken) {
    if (workspace.revision === 0 && !workspace.dirty && !data.length) {
      data = starter(today);
      persist();
      render();
    }
    if (!localStorage.getItem(key + ":intro")) {
      localStorage.setItem(key + ":intro", "1");
      tour();
    }
  }
  if (calendarToken) {
    go("Calendar");
    googleCalendar();
  }
  if (!navigator.onLine) note("Offline · Saved locally");
  addEventListener("online", sync);
  addEventListener("offline", () => note("Offline · Saved locally"));
  setInterval(() => {
    if (stopped) return;
    if (expires <= Date.now() / 1000)
      return lock("Reconnect to verify your session.");
    if (!document.hidden && !status.textContent.startsWith("Conflict")) sync();
  }, 15000);
}
function dispatch(event, attr) {
  if (workspace && expires <= Date.now() / 1000)
    return lock("Reconnect to verify your session.");
  const target = event.target.closest("[data-" + attr + "]");
  if (!target || !workspace || stopped) return;
  const actions = {
    go,
    menu,
    move,
    edit,
    adjust,
    jump,
    advance,
    shiftWeek,
    openItem,
    search,
    settings,
    profileSettings,
    tour,
    openDated,
    routineDay: () => {
      if (target.value) {
        selected = target.value;
        render();
      }
    },

    googleCalendar,
    clearAll,
    removeItem,
    logout,
    backup,

    importFile,
    closeDialog: () => modal.close(),
    schedule: (k) => {
      selected = k;
      edit(3);
    },
    pick: (k) => {
      selected = k;
      render();
    },
  };
  const tokens = {
    today,
    mode,
    selected,
    focusId,
    "this.value": +target.value,
    "+this.value": +target.value,
  };
  const match = /^(\w+)\((.*)\)$/.exec(target.dataset[attr]);
  if (!match || !Object.hasOwn(actions, match[1])) return;
  const args = match[2]
    ? match[2]
        .split(",")
        .map((value) =>
          Object.hasOwn(tokens, value)
            ? tokens[value]
            : value.startsWith("'")
              ? value.slice(1, -1)
              : Number(value),
        )
    : [];
  actions[match[1]](...args);
}
document.addEventListener("click", (e) => dispatch(e, "action"));
document.addEventListener("change", (e) => dispatch(e, "change"));
let dragging;
document.addEventListener("dragstart", (e) => {
  dragging = e.target.dataset.task;
});
document.addEventListener("dragend", () => (dragging = null));
document.addEventListener("dragover", (e) => {
  if (dragging) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  const column = e.target.closest("[data-column]");
  if (column && dragging && workspace && by(dragging)?.t === 3) {
    e.preventDefault();
    move(+dragging, +column.dataset.column);
  }
});

import { watchUpdates, startEditor } from "./updates.js";

let initialized = false;
const readyToSwitch = () => initialized && !busy && !modal.open && !dragging;
watchUpdates(readyToSwitch);
entry("Opening your workspace…", true);
startEditor(
  async () => {
    try {
      await start();
    } finally {
      initialized = true;
    }
  },
  lock,
  readyToSwitch,
);

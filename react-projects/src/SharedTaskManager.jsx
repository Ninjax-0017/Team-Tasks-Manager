import { useCallback, useEffect, useRef, useState } from "react";

/* ---- Data layer: talks to the Express backend in /server ---- */
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api/tasks";

async function request(path = "", method = "GET", body) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error("request failed");
  return res.json();
}
/* -------------------------------------------------------------- */

const COLUMNS = ["To do", "Doing", "Done"];
const EMPTY = { title: "", owner: "", due: "", priority: "Normal" };

const control =
  "rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-blue-950 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500";
const small = control + " text-sm";

const localToday = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export default function SharedTaskManager() {
  const [tasks, setTasks] = useState(null);
  const [draft, setDraft] = useState(EMPTY);
  const [person, setPerson] = useState("");
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState("");
  const [assign, setAssign] = useState(null); // { id, owner } while assigning
  const queue = useRef(Promise.resolve());

  // Run requests one at a time, then reload the list from the server
  const run = useCallback((change) => {
    const job = queue.current.then(async () => {
      try {
        if (change) await change();
        setTasks(await request());
        setError("");
        return true;
      } catch {
        setError(
          change
            ? "Your change wasn't saved. Try again."
            : "Couldn't load tasks. Retrying shortly."
        );
        return false;
      }
    });
    queue.current = job;
    return job;
  }, []);

  useEffect(() => {
    run();
    const timer = setInterval(() => run(), 8000); // pick up teammates' edits
    return () => clearInterval(timer);
  }, [run]);

  async function addTask(e) {
    e.preventDefault();
    const title = draft.title.trim();
    if (!title) return;
    const task = { ...draft, title, owner: draft.owner.trim() };
    const saved = await run(() => request("", "POST", task));
    if (saved) setDraft({ ...EMPTY, owner: task.owner });
  }

  const update = (id, patch) => run(() => request(`/${id}`, "PATCH", patch));
  const remove = (id) => run(() => request(`/${id}`, "DELETE"));
  async function saveAssignee(e) {
    e.preventDefault();
    const saved = await update(assign.id, { owner: assign.owner.trim() });
    if (saved) setAssign(null);
  }
  const field = (name) => ({
    value: draft[name],
    onChange: (e) => setDraft({ ...draft, [name]: e.target.value }),
  });

  const all = tasks || [];
  const people = [...new Set(all.map((t) => t.owner).filter(Boolean))].sort();
  const visible = all.filter(
    (t) =>
      (!person || t.owner === person) &&
      t.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-indigo-950 p-6 text-white-900 dark:text-white">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-bold w-40 text-center">Team Tasks Manager</h1>
        <label className="inline-block text-lg font-medium text-slate-700 dark:text-slate-300 ml-auto mt-4.5 max-sm:hidden invisible lg:hidden" htmlFor="priority">
          Priority
        </label>
        <input
          className={control}
          aria-label="Search tasks"
          placeholder="Search tasks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </header>

      <form onSubmit={addTask} className="mt-4 flex flex-wrap gap-2">
        <input className={control + " flex-1"} aria-label="Task" placeholder="Enter a task to do!" {...field("title")} />
        <input className={control} aria-label="Assignee" placeholder="Assignee" list="tm-people" {...field("owner")} />
        <datalist id="tm-people">
          {people.map((p) => <option key={p} value={p} />)}
        </datalist>
        <label className={control + " flex cursor-pointer items-center gap-2 focus-within:ring-2 focus-within:ring-blue-500"}>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Due</span>
          <input
            id="due"
            type="date"
            className="cursor-pointer bg-transparent scheme-light focus:outline-none dark:scheme-dark"
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // the browser's normal date input still works
              }
            }}
            {...field("due")}
          />
        </label>
        <select className={control} aria-label="Priority" {...field("priority")}>
          <option>Low</option>
          <option>Normal</option>
          <option>High</option>
        </select>
        <button className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:ml-20 duration-150" disabled={tasks === null}>Add task</button>
      </form>

      {error && <p role="alert" className="mt-3 font-semibold text-red-600 dark:text-red-400">{error}</p>}

      {people.length > 0 && (
        <nav aria-label="Filter by person" className="mt-4 flex flex-wrap gap-2">
          {["", ...people].map((p) => (
            <button key={p} className={control + (person === p ? " ring-2 ring-indigo-500" : "")} aria-pressed={person === p} onClick={() => setPerson(p)}>
              {p || "Everyone"}{" "}
              <b>{all.filter((t) => t.status !== "Done" && (!p || t.owner === p)).length}</b>
            </button>
          ))}
        </nav>
      )}

      <main className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        {COLUMNS.map((col, i) => {
          const items = visible
            .filter((t) => t.status === col)
            .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
          return (
            <section key={col}>
              <h2 className="mb-3 flex justify-between border-b-4 border-current pb-2 text-lg font-semibold">{col} <span>{items.length}</span></h2>
              {items.length === 0 && (
                <p className="text-sm text-slate-500 dark:text-slate-400">{tasks === null ? "Loading…" : "No tasks here."}</p>
              )}
              {items.map((t) => (
                <article
                  key={t.id}
                  className={`mb-3 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 ${
                    t.priority === "High" ? "border-l-4 border-l-red-500" : ""
                  }`}
                >
                  <h3 className="wrap-break-words font-semibold">{t.title}</h3>
                  <p className="my-2 text-sm text-slate-500 dark:text-slate-400">
                    {t.owner || "Unassigned"}
                    {t.due && (
                      <span className={col !== "Done" && t.due < localToday() ? "font-semibold text-red-600 dark:text-red-400" : ""}>
                        , due {t.due}
                      </span>
                    )}
                    {t.priority !== "Normal" && `, ${t.priority.toLowerCase()} priority`}
                  </p>
                  {t.transfer && (
                    <p className="mb-2 text-sm font-medium text-blue-600 dark:text-blue-400">
                      Transferred from {t.transfer.from || "Unassigned"} to {t.transfer.to || "Unassigned"}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {i > 0 && (
                      <button className={small} onClick={() => update(t.id, { status: COLUMNS[i - 1] })}>
                        Back
                      </button>
                    )}
                    {i < 2 && (
                      <button className={small} onClick={() => update(t.id, { status: COLUMNS[i + 1] })}>
                        {i === 0 ? "Start" : "Finish"}
                      </button>
                    )}
                    {col !== "Done" && (
                      <button className={small} onClick={() => setAssign({ id: t.id, owner: t.owner })}>
                        Assign
                      </button>
                    )}
                    <button
                      className={(confirmId === t.id ? "bg-red-700 text-white ml-auto p-3 rounded-3xl cursor-pointer" : "small + ml-auto bg-red-800 px-10.25 py-3 rounded-3xl cursor-pointer")}
                      onClick={() => (confirmId === t.id ? remove(t.id) : setConfirmId(t.id))}
                      onBlur={() => setConfirmId(null)}
                    >
                      {confirmId === t.id ? "Confirm delete" : "Delete"}
                    </button>
                  </div>
                  {col !== "Done" && assign?.id === t.id && (
                    <form onSubmit={saveAssignee} className="mt-5 flex flex-wrap gap-2">
                      <input
                        autoFocus
                        className={small + " flex-1"}
                        aria-label="Assign to"
                        placeholder="Assign to"
                        list="tm-people"
                        value={assign.owner}
                        onChange={(e) => setAssign({ ...assign, owner: e.target.value })}
                      />
                      <button className={small}>Save</button>
                      <button type="button" className={small} onClick={() => setAssign(null)}>
                        Cancel
                      </button>
                    </form>
                  )}
                </article>
              ))}
            </section>
          );
        })}
      </main>
    </div>
  );
}
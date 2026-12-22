import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Check,
  Trash2,
  Pencil,
  X,
  Search,
  Calendar,
} from 'lucide-react';

const STORAGE_KEY = 'vts_todos_v1';
const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };

const STARTER_TASKS = [
  {
    id: 'welcome-1',
    title: 'Explore the Victor Tech Solution portfolio',
    completed: true,
    priority: 'low',
    dueDate: '',
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'welcome-2',
    title: 'Try adding a new task with a priority and due date',
    completed: false,
    priority: 'medium',
    dueDate: '',
    createdAt: Date.now() - 3600000,
  },
];

function loadInitialTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return STARTER_TASKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : STARTER_TASKS;
  } catch {
    return STARTER_TASKS;
  }
}

export default function TodoApp() {
  const [tasks, setTasks] = useState(loadInitialTasks);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [filter, setFilter] = useState('all'); // all | active | completed
  const [sortBy, setSortBy] = useState('newest'); // newest | priority | due
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  function handleAdd(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setTasks((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: trimmed.slice(0, 160),
        completed: false,
        priority,
        dueDate,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setTitle('');
    setDueDate('');
  }

  function toggleTask(id) {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }

  function deleteTask(id) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setEditingText('');
    }
  }

  function startEdit(task) {
    setEditingId(task.id);
    setEditingText(task.title);
  }

  function commitEdit(id) {
    const trimmed = editingText.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, title: trimmed.slice(0, 160) } : t))
    );
    setEditingId(null);
    setEditingText('');
  }

  function clearCompleted() {
    setTasks((prev) => prev.filter((t) => !t.completed));
  }

  const completedCount = tasks.filter((t) => t.completed).length;
  const activeCount = tasks.length - completedCount;

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = tasks.filter((t) => {
      if (filter === 'active' && t.completed) return false;
      if (filter === 'completed' && !t.completed) return false;
      if (q && !t.title.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'priority') {
        const diff = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
        return diff !== 0 ? diff : b.createdAt - a.createdAt;
      }
      if (sortBy === 'due') {
        if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      return b.createdAt - a.createdAt;
    });
  }, [tasks, filter, sortBy, search]);

  return (
    <section className="py-10 sm:py-14 bg-white min-h-[75vh]">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </Link>

        <div className="mt-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">Interactive App</p>
            <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              To-Do Task Manager
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Organize your tasks with priorities, due dates, inline editing, and automatic local saving.
            </p>
          </div>
          <div className="text-sm text-slate-600 tabular-nums shrink-0">
            <span className="font-bold text-slate-900">{completedCount}</span> of{' '}
            <span className="font-bold text-slate-900">{tasks.length}</span> completed
          </div>
        </div>

        {/* Add task form */}
        <form onSubmit={handleAdd} className="mt-8 vt-card p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="todo-title" className="sr-only">
                Task title
              </label>
              <input
                id="todo-title"
                type="text"
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to get done?"
                className="vt-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="todo-priority" className="sr-only">
                Priority
              </label>
              <select
                id="todo-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="vt-input text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="todo-due" className="sr-only">
                Due date
              </label>
              <input
                id="todo-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="vt-input text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="vt-btn-primary w-full h-full min-h-[44px] px-4 text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </form>

        {/* Controls */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {[
              { id: 'all', label: `All (${tasks.length})` },
              { id: 'active', label: `Active (${activeCount})` },
              { id: 'completed', label: `Done (${completedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                className="vt-input pl-9 py-2 text-sm sm:w-48"
              />
            </div>

            <select
              aria-label="Sort tasks"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="vt-input py-2 text-sm w-auto"
            >
              <option value="newest">Sort: Newest</option>
              <option value="priority">Sort: Priority</option>
              <option value="due">Sort: Due date</option>
            </select>
          </div>
        </div>

        {/* Task List */}
        <div className="mt-5 vt-card overflow-hidden">
          {visibleTasks.length === 0 ? (
            <p className="p-10 text-sm text-slate-500 text-center">
              {tasks.length === 0
                ? 'Your task list is empty. Add your first task above.'
                : 'No tasks match your current filter or search.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visibleTasks.map((task) => {
                const isEditing = editingId === task.id;
                const priorityTextColor =
                  task.priority === 'high'
                    ? 'text-red-700'
                    : task.priority === 'medium'
                      ? 'text-blue-700'
                      : 'text-slate-500';

                return (
                  <li
                    key={task.id}
                    className="p-4 sm:px-5 flex items-start sm:items-center gap-3.5 hover:bg-slate-50/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? `Mark "${task.title}" active`
                          : `Mark "${task.title}" completed`
                      }
                      className={`mt-0.5 sm:mt-0 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        task.completed
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white border-slate-300 hover:border-blue-500'
                      }`}
                    >
                      {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            maxLength={160}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit(task.id);
                              if (e.key === 'Escape') {
                                setEditingId(null);
                                setEditingText('');
                              }
                            }}
                            className="vt-input py-1.5 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(task.id)}
                            className="vt-btn-primary px-3 py-1.5 text-xs cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditingText('');
                            }}
                            aria-label="Cancel edit"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <p
                            onDoubleClick={() => startEdit(task)}
                            className={`text-sm sm:text-base font-medium break-words ${
                              task.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className={`font-medium capitalize ${priorityTextColor}`}>
                              {task.priority} priority
                            </span>
                            {task.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Calendar className="w-3 h-3" />
                                  <span>Due {task.dueDate}</span>
                                </span>
                              </>
                            )}
                          </p>
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(task)}
                          aria-label={`Edit "${task.title}"`}
                          className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          aria-label={`Delete "${task.title}"`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {tasks.length > 0 && (
            <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-500">
              <span className="tabular-nums">
                {activeCount} {activeCount === 1 ? 'task' : 'tasks'} remaining · Saved in browser storage
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="font-semibold text-slate-600 hover:text-red-600 transition-colors cursor-pointer"
                >
                  Clear completed
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

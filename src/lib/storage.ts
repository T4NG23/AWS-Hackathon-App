export type Task = {
  id: string
  title: string
  notes?: string
  dueAt?: string // ISO string
  createdAt: string // ISO string
  completedAt?: string // ISO string
}

export type EmergencyContact = {
  name: string
  phone: string
}

const TASKS_KEY = 'memento.tasks'
const CONTACT_KEY = 'memento.emergencyContact'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export function getTasks(): Task[] {
  return readJson<Task[]>(TASKS_KEY, [])
}

export function saveTasks(tasks: Task[]): void {
  writeJson(TASKS_KEY, tasks)
}

export function addTask(task: Omit<Task, 'id' | 'createdAt'>): Task {
  const now = new Date().toISOString()
  const newTask: Task = { id: crypto.randomUUID(), createdAt: now, ...task }
  const tasks = getTasks()
  tasks.push(newTask)
  saveTasks(tasks)
  return newTask
}

export function completeTask(taskId: string): void {
  const tasks = getTasks().map(t =>
    t.id === taskId && !t.completedAt
      ? { ...t, completedAt: new Date().toISOString() }
      : t
  )
  saveTasks(tasks)
}

export function getUpcomingTasks(): Task[] {
  return getTasks()
    .filter(t => !t.completedAt)
    .sort((a, b) => {
      const aTime = a.dueAt ? Date.parse(a.dueAt) : Date.parse(a.createdAt)
      const bTime = b.dueAt ? Date.parse(b.dueAt) : Date.parse(b.createdAt)
      return aTime - bTime
    })
}

export function getCompletedTasks(): Task[] {
  return getTasks()
    .filter(t => !!t.completedAt)
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!))
}

export function getEmergencyContact(): EmergencyContact | null {
  return readJson<EmergencyContact | null>(CONTACT_KEY, null)
}

export function setEmergencyContact(contact: EmergencyContact): void {
  writeJson(CONTACT_KEY, contact)
}



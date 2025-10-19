import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getCompletedTasks, type Task } from '@/lib/storage'

export default function CompletedLog() {
  const [tasks, setTasks] = useState<Task[]>([])

  useEffect(() => {
    setTasks(getCompletedTasks())
  }, [])

  return (
    <div className="screen">
      <Card>
        <CardHeader>
          <CardTitle>Completed</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {tasks.length === 0 && <div>No completed tasks yet.</div>}
          {tasks.map(task => (
            <div key={task.id} className="rounded-lg border p-3">
              <div className="font-medium">{task.title}</div>
              {task.notes && <div className="text-sm opacity-80">{task.notes}</div>}
              {task.completedAt && (
                <div className="text-xs opacity-70">Completed {new Date(task.completedAt).toLocaleString()}</div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}



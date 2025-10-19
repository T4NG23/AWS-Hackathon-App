import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { completeTask, getUpcomingTasks, type Task } from '@/lib/storage'

export default function UpcomingTasks() {
  const [tasks, setTasks] = useState<Task[]>([])

  useEffect(() => {
    setTasks(getUpcomingTasks())
  }, [])

  function markDone(id: string) {
    completeTask(id)
    setTasks(getUpcomingTasks())
  }

  return (
    <div className="screen">
      <Card>
        <CardHeader>
          <CardTitle>Upcoming Tasks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {tasks.length === 0 && <div>No upcoming tasks yet.</div>}
          {tasks.map(task => (
            <div key={task.id} className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="font-medium">{task.title}</div>
                {task.notes && <div className="text-sm opacity-80">{task.notes}</div>}
                <div className="text-xs opacity-70">
                  {task.dueAt ? new Date(task.dueAt).toLocaleString() : 'No due date'}
                </div>
              </div>
              <Button onClick={() => markDone(task.id)} variant="secondary">Done</Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}



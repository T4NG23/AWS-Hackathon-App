import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { getCompletedTasks, type Task } from '@/lib/storage'
import { useNavigate } from 'react-router-dom'

export default function CompletedLog() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Simulate loading
    setTimeout(() => {
      setTasks(getCompletedTasks())
      setIsLoading(false)
    }, 800)
  }, [])

  return (
    <div className="screen relative">
      {/* Back Button */}
      <Button
        onClick={() => navigate('/')}
        className="absolute top-4 left-4 bg-white rounded-lg p-2 shadow-md border hover:bg-gray-50 transition duration-150 z-10"
        aria-label="Back to home"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-gray-600">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
        </svg>
      </Button>

      <Card className="mx-4">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-center">Completed Tasks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
              <p className="text-lg text-gray-600">Loading your completed tasks...</p>
            </div>
          ) : tasks.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-6xl mb-4">🎉</div>
              <h3 className="text-xl font-semibold text-gray-700 mb-2">Great job!</h3>
              <p className="text-gray-600">You haven't completed any tasks yet, but that's okay!</p>
              <Button 
                onClick={() => navigate('/new')}
                className="mt-4 bg-green-600 hover:bg-green-700 text-white px-6 py-3 text-lg font-bold"
              >
                Create Your First Task
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                <p className="text-center text-green-800 font-semibold">
                  🎉 You've completed {tasks.length} task{tasks.length !== 1 ? 's' : ''}!
                </p>
              </div>
              {tasks.map(task => (
                <div key={task.id} className="rounded-lg border border-green-200 bg-green-50 p-4 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="font-semibold text-lg text-gray-800 mb-1">{task.title}</div>
                      {task.notes && <div className="text-gray-600 mb-2">{task.notes}</div>}
                      {task.completedAt && (
                        <div className="text-sm text-green-700 font-medium">
                          ✅ Completed {new Date(task.completedAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                    <div className="text-2xl ml-2">🎉</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}



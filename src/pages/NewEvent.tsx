import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { addTask } from '@/lib/storage'
import { useNavigate } from 'react-router-dom'

// Custom Time Picker Component
const TimePicker = ({ value, onChange }: { value: string, onChange: (value: string) => void }) => {
  const [hours, setHours] = useState(12)
  const [minutes, setMinutes] = useState(0)
  const [showPicker, setShowPicker] = useState(false)
  const [pickerRef, setPickerRef] = useState<HTMLDivElement | null>(null)

  // Close picker when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickerRef && !pickerRef.contains(event.target as Node)) {
        setShowPicker(false)
      }
    }

    if (showPicker) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showPicker, pickerRef])

  const handleTimeChange = (newHours: number, newMinutes: number) => {
    setHours(newHours)
    setMinutes(newMinutes)
    const timeString = `${newHours.toString().padStart(2, '0')}:${newMinutes.toString().padStart(2, '0')}`
    onChange(timeString)
  }

  const generateTimeOptions = (max: number) => {
    return Array.from({ length: max }, (_, i) => i)
  }

  return (
    <div className="relative">
      <Button
        type="button"
        onClick={() => setShowPicker(!showPicker)}
        className="w-full h-12 text-base p-3 justify-start bg-white border border-gray-300 hover:bg-gray-50"
      >
        {value || 'Select time (optional)'}
      </Button>
      
      {showPicker && (
        <div ref={setPickerRef} className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-10 p-3">
          <div className="flex items-center space-x-4">
            <div className="flex-1">
              <Label className="text-sm font-semibold block mb-2">Hours</Label>
              <div className="h-32 overflow-y-auto border border-gray-200 rounded">
                {generateTimeOptions(24).map(hour => (
                  <button
                    key={hour}
                    type="button"
                    onClick={() => handleTimeChange(hour, minutes)}
                    className={`w-full p-2 text-sm hover:bg-gray-100 ${
                      hours === hour ? 'bg-blue-100 text-blue-800 font-semibold' : ''
                    }`}
                  >
                    {hour.toString().padStart(2, '0')}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1">
              <Label className="text-sm font-semibold block mb-2">Minutes</Label>
              <div className="h-32 overflow-y-auto border border-gray-200 rounded">
                {generateTimeOptions(60).map(minute => (
                  <button
                    key={minute}
                    type="button"
                    onClick={() => handleTimeChange(hours, minute)}
                    className={`w-full p-2 text-sm hover:bg-gray-100 ${
                      minutes === minute ? 'bg-blue-100 text-blue-800 font-semibold' : ''
                    }`}
                  >
                    {minute.toString().padStart(2, '0')}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <Button
              type="button"
              onClick={() => setShowPicker(false)}
              className="flex-1 h-8 text-sm"
              variant="secondary"
            >
              Done
            </Button>
            <Button
              type="button"
              onClick={() => {
                onChange('')
                setHours(12)
                setMinutes(0)
                setShowPicker(false)
              }}
              className="flex-1 h-8 text-sm"
              variant="outline"
            >
              Clear
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function NewEvent() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    
    setIsSubmitting(true)
    // Combine date and time if both are provided
    let dueAt = undefined
    if (dueDate && dueTime) {
      dueAt = `${dueDate}T${dueTime}:00`
    } else if (dueDate) {
      dueAt = dueDate
    }
    
    // Simulate AI processing
    setTimeout(() => {
      addTask({ title: title.trim(), notes: notes.trim() || undefined, dueAt })
      setIsSubmitting(false)
      navigate('/upcoming')
    }, 1500)
  }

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
          <CardTitle className="text-xl font-bold text-center">Create New Event</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-6">
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="title" className="text-base font-semibold block">What do you need to remember?</Label>
              <Input 
                id="title" 
                value={title} 
                onChange={e => setTitle(e.target.value)} 
                required 
                className="text-base p-3 h-12 w-full"
                placeholder="e.g., Take medication, Call doctor"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes" className="text-base font-semibold block">Additional notes (optional)</Label>
              <Textarea 
                id="notes" 
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                rows={3} 
                className="text-base p-3 w-full resize-none"
                placeholder="Any extra details..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate" className="text-base font-semibold block">When is this due? (optional)</Label>
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <Label htmlFor="dueDate" className="text-sm font-medium block mb-1">Date</Label>
                  <Input 
                    id="dueDate" 
                    type="date" 
                    value={dueDate} 
                    onChange={e => setDueDate(e.target.value)} 
                    className="text-base p-3 h-12 w-full"
                  />
                </div>
                <div>
                  <Label htmlFor="dueTime" className="text-sm font-medium block mb-1">Time (optional)</Label>
                  <TimePicker value={dueTime} onChange={setDueTime} />
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-3">
              <Button 
                type="submit" 
                className="flex-1 h-14 text-base font-bold bg-green-600 hover:bg-green-700"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Saving...' : 'Save Event'}
              </Button>
              <Button 
                type="button" 
                variant="secondary" 
                className="flex-1 h-14 text-base font-bold" 
                onClick={() => navigate('/')}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}



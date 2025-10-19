import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Constants from the original GuardingSettings
const ACCENT_COLOR = '#b7f0ba';
const ACCENT_HOVER_COLOR = '#a7e0a9';
const DARK_ACCENT_COLOR = '#558B2F';
const MEDIUM_ACCENT_COLOR = '#8BC34A';

interface GuardianDashboardProps {
  state: any;
  dispatch: any;
  patchData: any;
  togglePage: (page: string) => void;
  isLoading: boolean;
  error: string | null;
  message: string;
}

// Calendar Component with Week View
const CalendarComponent = ({ events, onEventClick }: { events: any[], onEventClick: (event: any) => void }) => {
  const today = new Date();
  const currentDay = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  
  // Get the start of the current week (Sunday)
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - currentDay);
  
  // Get events for current week
  const getEventsForDay = (dayDate: Date) => {
    const targetDate = dayDate.toISOString().split('T')[0];
    return events.filter(e => e.dueDate === targetDate && !e.isCompleted);
  };

  const dayNames = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
  
  // Generate 8 days (Previous 4 days + Current/Next 3 days)
  const weekDates = Array.from({ length: 8 }, (_, i) => {
    const date = new Date(today);
    // Start from 4 days ago, go to 3 days ahead
    date.setDate(today.getDate() - 4 + i);
    return date;
  });

  return (
    <div className="w-full max-w-4xl bg-white rounded-lg border border-gray-300 shadow-inner mx-auto">
      {/* Header */}
      <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
        <div className="text-center font-bold text-lg" style={{ color: DARK_ACCENT_COLOR }}>
          8-Day View: {weekDates[0].toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric'
          })} - {weekDates[7].toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: 'numeric'
          })}
        </div>
      </div>
      
      {/* Week Grid - 8 Days */}
      <div className="grid grid-cols-8 gap-1">
        
        {weekDates.map((dayDate, index) => {
          const day = dayDate.getDate();
          const dayEvents = getEventsForDay(dayDate);
          const hasEvents = dayEvents.length > 0;
          const isToday = dayDate.toDateString() === today.toDateString();
          const isWeekend = index === 3 || index === 4; // Saturday and Sunday (now at positions 3 and 4)
          const dayName = dayNames[index];
          
          return (
            <div key={index} className="relative group">
              {/* Day Name Header */}
              <div className="p-1 text-center text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-200 border-b-0">
                {dayName}
              </div>
              
              {/* Day Box */}
              <div 
                className={`border border-gray-200 min-h-[80px] bg-white hover:bg-gray-50 transition-colors cursor-pointer ${
                  selectedDay && selectedDay.toDateString() === dayDate.toDateString() ? 'ring-2 ring-blue-500' : ''
                }`}
                onClick={() => setSelectedDay(dayDate)}
              >
                <div 
                  className={`w-full h-full p-2 flex flex-col transition-all duration-200
                    ${isToday ? `bg-[${ACCENT_COLOR}] text-gray-900 font-bold` : ''}
                    ${hasEvents ? 'bg-orange-50 border-l-4 border-l-orange-400' : ''}
                    ${isWeekend ? 'text-gray-500' : 'text-gray-900'}
                  `}
                >
                  <div className="text-xs font-medium mb-1">
                    {day}
                  </div>
                  {hasEvents && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {dayEvents.slice(0, 2).map((event, idx) => (
                        <div key={idx} className="w-1.5 h-1.5 bg-orange-500 rounded-full"></div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
                      )}
                    </div>
                  )}
                </div>
                
                {/* Enhanced Hover Tooltip */}
                {dayEvents.length > 0 && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-gray-900 text-white text-xs rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap z-20 min-w-max shadow-xl">
                    <div className="font-bold mb-1 text-center">{dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}</div>
                    {dayEvents.slice(0, 3).map((event, idx) => (
                      <div key={idx} className="text-xs mb-0.5">
                        • {event.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-xs text-gray-300">+{dayEvents.length - 3} more</div>
                    )}
                    <div className="text-xs text-gray-400 mt-1 text-center">Click for details</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      
      {/* Event Details Panel */}
      {selectedDay && (
        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-bold text-blue-800">
              Events for {selectedDay.toLocaleDateString('en-US', { 
                weekday: 'long', 
                month: 'long', 
                day: 'numeric',
                year: 'numeric'
              })}
            </h3>
            <button
              onClick={() => setSelectedDay(null)}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              ✕ Close
            </button>
          </div>
          
          {getEventsForDay(selectedDay).length > 0 ? (
            <div className="space-y-2">
              {getEventsForDay(selectedDay).map((event, idx) => (
                <div 
                  key={idx} 
                  className="bg-white p-3 rounded-lg border border-blue-200 shadow-sm cursor-pointer hover:bg-blue-50 hover:border-blue-300 transition-colors"
                  onClick={() => onEventClick(event)}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-semibold text-gray-800">{event.title}</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        <span className="font-medium">Priority:</span> {event.priority} | 
                        <span className="font-medium ml-2">Category:</span> {event.category}
                      </p>
                      {event.voice && (
                        <p className="text-sm text-gray-600">
                          <span className="font-medium">Voice:</span> {event.voice}
                        </p>
                      )}
                      <p className="text-sm text-gray-600">
                        <span className="font-medium">Due Date:</span> {event.dueDate}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        event.priority === 'High' ? 'bg-red-100 text-red-700' :
                        event.priority === 'Medium' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-green-100 text-green-700'
                      }`}>
                        {event.priority}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-blue-600 font-medium">
                    Click to view/edit details →
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4">
              <p className="text-gray-600">No events scheduled for this day</p>
            </div>
          )}
        </div>
      )}
      
      {/* Legend */}
      <div className="flex justify-center space-x-6 p-4 bg-gray-50 text-sm">
        <div className="flex items-center">
          <div className={`w-3 h-3 rounded mr-2`} style={{ backgroundColor: ACCENT_COLOR }}></div>
          Today
        </div>
        <div className="flex items-center">
          <div className="w-3 h-3 bg-orange-500 rounded mr-2"></div>
          Events
        </div>
        <div className="flex items-center">
          <div className="w-3 h-3 bg-gray-400 rounded mr-2"></div>
          More Events
        </div>
      </div>
    </div>
  );
};

// Event Details Modal
const EventDetailsModal = ({ event, closeModal }: { event: any, closeModal: () => void }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 transform transition-all duration-300 border-t-8" style={{ borderTopColor: DARK_ACCENT_COLOR }}>
        <h3 className="text-2xl font-bold mb-6" style={{ color: DARK_ACCENT_COLOR }}>Event Details</h3>
        
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Title</Label>
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-900">
              {event.title}
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Due Date</Label>
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-900">
                {event.dueDate}
              </div>
            </div>
            <div className="space-y-1">
              <Label>Priority</Label>
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-900">
                {event.priority}
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Category</Label>
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-900">
                {event.category}
              </div>
            </div>
            <div className="space-y-1">
              <Label>Reminder Voice</Label>
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-900">
                {event.voice}
              </div>
            </div>
          </div>
          
          <div className="space-y-1">
            <Label>Status</Label>
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 text-gray-900">
              {event.isCompleted ? 'Completed' : 'Pending'}
            </div>
          </div>
        </div>
        
        <div className="flex justify-end pt-4">
          <Button onClick={closeModal} className="bg-white border text-gray-900 shadow-md transition duration-150 hover:shadow-gray-300/50" style={{ borderColor: MEDIUM_ACCENT_COLOR }}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

// Event Creation Modal
const EventCreationModal = ({ state, dispatch, patchData, closeModal }: { state: any, dispatch: any, patchData: any, closeModal: () => void }) => {
  const [formData, setFormData] = useState({
    title: '',
    dueDate: new Date().toISOString().substring(0, 10),
    priority: 'Medium',
    category: 'Appointment',
    voice: state.familySettings.defaultVoice,
    isAI: false,
    isCompleted: false,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) {
      console.error('Event title is required.');
      return;
    }

    const newEvent = { ...formData, id: 'e' + Date.now() };
    const newEventsArray = [...state.events, newEvent];

    dispatch({ type: 'ADD_EVENT', payload: newEvent });
    patchData({ events: newEventsArray });

    closeModal();
  };

  const availableVoices = ['Zephyr (Bright)', 'Puck (Upbeat)', 'Charon (Informative)', 'Kore (Firm)'];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 transform transition-all duration-300 border-t-8" style={{ borderTopColor: DARK_ACCENT_COLOR }}>
        <h3 className="text-2xl font-bold mb-6" style={{ color: DARK_ACCENT_COLOR }}>Schedule New Memento</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="title">Title</Label>
            <Input 
              name="title" 
              value={formData.title} 
              onChange={handleChange} 
              placeholder="e.g., Medication reminder" 
              className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-opacity-50 transition duration-150"
              style={{ focusRingColor: MEDIUM_ACCENT_COLOR }}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="dueDate">Due Date</Label>
              <Input 
                type="date" 
                name="dueDate" 
                value={formData.dueDate} 
                onChange={handleChange} 
                className="w-full p-3 border border-gray-200 rounded-lg transition duration-150" 
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="priority">Priority</Label>
              <select 
                name="priority" 
                value={formData.priority} 
                onChange={handleChange} 
                className="w-full p-3 border border-gray-200 rounded-lg appearance-none bg-white transition duration-150"
              >
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="category">Category</Label>
              <select 
                name="category" 
                value={formData.category} 
                onChange={handleChange} 
                className="w-full p-3 border border-gray-200 rounded-lg appearance-none bg-white transition duration-150"
              >
                <option>Appointment</option>
                <option>Medication</option>
                <option>Social</option>
                <option>Reminder</option>
                <option>Self-Care</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="voice">Reminder Voice</Label>
              <select 
                name="voice" 
                value={formData.voice} 
                onChange={handleChange} 
                className="w-full p-3 border border-gray-200 rounded-lg appearance-none bg-white transition duration-150"
              >
                {availableVoices.map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <Button type="button" onClick={closeModal} variant="secondary">
              Cancel
            </Button>
            <Button type="submit" className="bg-white border text-gray-900 shadow-md transition duration-150 hover:shadow-gray-300/50" style={{ borderColor: MEDIUM_ACCENT_COLOR }}>
              Schedule
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Event Row Component
const EventRow = ({ event, handleToggleComplete }: { event: any, handleToggleComplete: (id: string) => void }) => {
  const priorityStyle = {
    'High': 'bg-red-100 text-red-700 border-red-300',
    'Medium': 'bg-yellow-100 text-yellow-700 border-yellow-300',
    'Low': 'bg-green-100 text-green-700 border-green-300',
  }[event.priority as keyof typeof priorityStyle];

  return (
    <div className="flex justify-between items-center p-3 border-b border-gray-100 last:border-b-0 transition-colors duration-100 hover:bg-gray-50 rounded-lg">
      <div className="flex flex-col">
        <span className={`font-bold text-gray-800 ${event.isAI ? 'text-green-700' : 'text-gray-900'}`}>
          {event.title}
        </span>
        <div className="flex items-center space-x-2 mt-1">
          <span className={`text-xs font-medium border rounded-full px-2 ${priorityStyle}`}>
            {event.priority} Priority
          </span>
          <span className="text-xs text-gray-500">
            Due: {event.dueDate}
          </span>
        </div>
      </div>
      <button
        onClick={() => handleToggleComplete(event.id)}
        className="p-2 text-gray-900 rounded-full hover:opacity-80 transition duration-150 shadow-md text-sm"
        style={{ backgroundColor: ACCENT_COLOR }}
        aria-label="Mark task as complete"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
        </svg>
      </button>
    </div>
  );
};

export default function GuardianDashboard({ state, dispatch, patchData, togglePage, isLoading, error, message }: GuardianDashboardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const { events, userProfile } = state;

  const incompleteEvents = events.filter((e: any) => !e.isCompleted).sort((a: any, b: any) => new Date(a.dueDate) - new Date(b.dueDate));
  const aiReminders = incompleteEvents.filter((e: any) => e.isAI);
  const userInputEvents = incompleteEvents.filter((e: any) => !e.isAI);

  const mockMetrics = [
    { day: '6 days ago', rate: 60, tasks: 3, completed: 2, total: 3, tasksList: ['Morning medication', 'Doctor appointment', 'Evening walk'] },
    { day: '5 days ago', rate: 75, tasks: 4, completed: 3, total: 4, tasksList: ['Breakfast', 'Physical therapy', 'Medication', 'Family call'] },
    { day: '4 days ago', rate: 80, tasks: 5, completed: 4, total: 5, tasksList: ['Morning routine', 'Grocery shopping', 'Lunch', 'Exercise', 'Medication'] },
    { day: '3 days ago', rate: 70, tasks: 3, completed: 2, total: 3, tasksList: ['Breakfast', 'Doctor visit', 'Evening medication'] },
    { day: '2 days ago', rate: 90, tasks: 6, completed: 5, total: 6, tasksList: ['Morning walk', 'Breakfast', 'Medication', 'Physical therapy', 'Lunch', 'Evening routine'] },
    { day: '1 day ago', rate: 85, tasks: 5, completed: 4, total: 5, tasksList: ['Morning medication', 'Exercise', 'Lunch', 'Family visit', 'Evening medication'] },
    { day: 'Today', rate: 95, tasks: 7, completed: 6, total: 7, tasksList: ['Morning routine', 'Breakfast', 'Medication', 'Physical therapy', 'Lunch', 'Exercise', 'Evening medication'] }
  ]; 

  const handleToggleComplete = (eventId: string) => {
    dispatch({ type: 'TOGGLE_COMPLETE_EVENT', payload: eventId });
    const updatedEvents = events.map((e: any) =>
      e.id === eventId ? { ...e, isCompleted: !e.isCompleted } : e
    );
    patchData({ events: updatedEvents });
  };

  const handleEventClick = (event: any) => {
    setSelectedEvent(event);
  };

  return (
    <div className="p-6 bg-white min-h-screen font-sans">
      {/* Back Button */}
      <Button
        onClick={() => togglePage('Auth')}
        className="mb-6 p-2 bg-white hover:bg-gray-100 rounded-lg text-gray-600 font-bold transition duration-150 flex items-center shadow-sm border border-gray-300"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 mr-1">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
        </svg>
        Back to Main Menu
      </Button>
      
      <h1 className="text-2xl font-black mb-6 text-black">🛡️ Guardian Dashboard</h1>

      {/* Control Row */}
      <div className="flex justify-between items-center mb-6 space-x-3 border-b border-gray-200 pb-4">
        <p className="text-lg font-bold text-gray-700 whitespace-nowrap overflow-hidden text-ellipsis">
          Guardian
        </p>
        <div className='flex space-x-2'>
          <Button
            onClick={() => setIsModalOpen(true)}
            className="p-3 bg-white border text-sm font-bold transition duration-150 shadow-md flex items-center hover:opacity-80"
            style={{ borderColor: MEDIUM_ACCENT_COLOR, color: DARK_ACCENT_COLOR }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5 mr-1">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            New Memento
          </Button>
          <Button
            onClick={() => togglePage('GuardianSettings')}
            className="p-3 bg-white hover:bg-gray-100 text-gray-600 rounded-xl text-sm font-bold transition duration-150 shadow-md border border-gray-300"
          >
            Settings
          </Button>
        </div>
      </div>

      {/* Calendar View */}
      <Card className="mb-6 border-2 border-gray-300">
        <CardHeader>
          <CardTitle style={{ color: DARK_ACCENT_COLOR }}>Calendar View</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="text-4xl mb-4">📅</div>
            <p className="text-gray-600 mb-4">View your calendar with all events and reminders</p>
            <Button
              onClick={() => setIsCalendarOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 text-lg font-bold"
            >
              Open Calendar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Metrics Graph */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Task Completion Rate (%)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 p-4 border-b border-gray-200">
            {mockMetrics.map((metric, index) => (
              <div key={index} className="group relative">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">{metric.day}</span>
                  <span className="text-sm font-bold text-gray-900">{metric.rate}%</span>
                </div>
                
                {/* Progress Bar */}
                <div className="w-full bg-gray-200 rounded-full h-3 relative overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 transform hover:scale-y-110 cursor-pointer ${
                      metric.rate > 80 ? 'bg-teal-500 hover:bg-teal-600' : 
                      metric.rate > 70 ? 'bg-yellow-500 hover:bg-yellow-600' : 
                      'bg-red-500 hover:bg-red-600'
                    }`}
                    style={{ width: `${metric.rate}%` }}
                    title={`${metric.rate}% completion rate, ${metric.completed}/${metric.total} tasks completed`}
                  ></div>
                </div>
                
                <div className="flex justify-between items-center mt-1">
                  <span className="text-xs text-gray-500">{metric.completed}/{metric.total} tasks completed</span>
                  <span className={`text-xs font-medium ${
                    metric.rate > 80 ? 'text-teal-600' : 
                    metric.rate > 70 ? 'text-yellow-600' : 
                    'text-red-600'
                  }`}>
                    {metric.rate > 80 ? 'Excellent' : metric.rate > 70 ? 'Good' : 'Needs Improvement'}
                  </span>
                </div>
                
                {/* Enhanced Hover Tooltip */}
                <div className="absolute bottom-full left-0 mb-3 bg-gray-900 text-white text-xs rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap z-20 min-w-max shadow-xl">
                  <div className="font-bold mb-1 text-center">{metric.rate}% Completion</div>
                  <div className="text-gray-300 text-center mb-2">{metric.completed}/{metric.total} tasks</div>
                  <div className="border-t border-gray-600 pt-2">
                    <div className="font-semibold mb-1 text-yellow-300">Tasks:</div>
                    {metric.tasksList.slice(0, 3).map((task, idx) => (
                      <div key={idx} className="text-xs mb-0.5">• {task}</div>
                    ))}
                    {metric.tasksList.length > 3 && (
                      <div className="text-xs text-gray-400">+{metric.tasksList.length - 3} more</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          
        </CardContent>
      </Card>

      {/* Upcoming Tasks */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle style={{ color: DARK_ACCENT_COLOR }}>Upcoming Mementos & Reminders</CardTitle>
        </CardHeader>
        <CardContent>
          <div className='max-h-80 overflow-y-auto space-y-2'>
            <h4 className="text-lg font-extrabold mb-3 mt-4 border-t pt-4" style={{ color: DARK_ACCENT_COLOR }}>
              AI-Scheduled Reminders ({aiReminders.length})
            </h4>
            {aiReminders.length > 0 ? aiReminders.map((event: any) => (
              <EventRow key={event.id} event={event} handleToggleComplete={handleToggleComplete} />
            )) : <p className="text-sm text-gray-500 mb-2 p-3 bg-gray-50 rounded-lg">No active AI reminders.</p>}

            <h4 className="text-lg font-extrabold mb-3 mt-4 text-gray-700 border-t pt-4">
              Family/User Input Events ({userInputEvents.length})
            </h4>
            {userInputEvents.length > 0 ? userInputEvents.map((event: any) => (
              <EventRow key={event.id} event={event} handleToggleComplete={handleToggleComplete} />
            )) : <p className="text-sm text-gray-500 p-3 bg-gray-50 rounded-lg">No scheduled family/user events.</p>}
          </div>

        </CardContent>
      </Card>

      {isModalOpen && (
        <EventCreationModal
          state={state}
          dispatch={dispatch}
          patchData={patchData}
          closeModal={() => setIsModalOpen(false)}
        />
      )}

      {selectedEvent && (
        <EventDetailsModal
          event={selectedEvent}
          closeModal={() => setSelectedEvent(null)}
        />
      )}

      {/* Calendar Popup Modal */}
      {isCalendarOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-2xl font-bold" style={{ color: DARK_ACCENT_COLOR }}>Calendar View</h3>
              <Button
                onClick={() => setIsCalendarOpen(false)}
                className="p-2 hover:bg-gray-200 rounded-lg transition duration-150"
                variant="ghost"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </Button>
            </div>
            
            {/* Modal Content */}
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <CalendarComponent events={events} onEventClick={handleEventClick} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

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

// Calendar Component
const CalendarComponent = ({ events }: { events: any[] }) => {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate(); 
  const startDay = new Date(currentYear, currentMonth, 1).getDay(); 
  const eventDays = events.filter(e => !e.isCompleted).map(e => new Date(e.dueDate).getDate());
  const isEventDay = (day: number) => eventDays.includes(day);

  const days = Array(startDay).fill(null).concat(
    Array.from({ length: daysInMonth }, (_, i) => i + 1)
  );
  const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; 

  return (
    <div className="p-3 bg-white rounded-lg border border-gray-300 shadow-inner">
      <div className="text-center font-extrabold text-xl mb-3" style={{ color: DARK_ACCENT_COLOR }}>
        {today.toLocaleString('default', { month: 'long', year: 'numeric' })}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm font-bold text-gray-500">
        {dayNames.map((d, index) => <div key={index}>{d}</div>)} 
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-base">
        {days.map((day, index) => (
          <div 
            key={index} 
            className={`p-1 rounded-full aspect-square flex items-center justify-center transition-colors duration-150
              ${day === null ? 'text-gray-300' : 'text-gray-700'}
              ${day === today.getDate() ? `bg-[${ACCENT_COLOR}] text-gray-900 font-bold shadow-md` : ''}
              ${day !== null && day !== today.getDate() && isEventDay(day) ? 'bg-orange-100 text-orange-800 font-medium border border-orange-200' : ''}
            `}
          >
            {day}
          </div>
        ))}
      </div>
      <div className="flex justify-center space-x-4 mt-3 text-xs font-medium">
        <div className="flex items-center"><span className={`w-2 h-2 rounded-full mr-1`} style={{ backgroundColor: ACCENT_COLOR }}></span> Today</div>
        <div className="flex items-center"><span className="w-2 h-2 rounded-full bg-orange-100 mr-1 border border-orange-300"></span> Event Day</div>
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
  const { events, userProfile } = state;

  const incompleteEvents = events.filter((e: any) => !e.isCompleted).sort((a: any, b: any) => new Date(a.dueDate) - new Date(b.dueDate));
  const aiReminders = incompleteEvents.filter((e: any) => e.isAI);
  const userInputEvents = incompleteEvents.filter((e: any) => !e.isAI);

  const mockMetrics = [60, 75, 80, 70, 90, 85, 95]; 

  const handleToggleComplete = (eventId: string) => {
    dispatch({ type: 'TOGGLE_COMPLETE_EVENT', payload: eventId });
    const updatedEvents = events.map((e: any) =>
      e.id === eventId ? { ...e, isCompleted: !e.isCompleted } : e
    );
    patchData({ events: updatedEvents });
  };

  return (
    <div className="p-6 bg-white min-h-screen font-sans">
      <h1 className="text-4xl font-black mb-6" style={{ color: DARK_ACCENT_COLOR }}>Memento Dashboard</h1>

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
          <CalendarComponent events={events} />
        </CardContent>
      </Card>

      {/* Metrics Graph */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Task Completion Rate (%)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-32 flex justify-around items-end space-x-2 p-2 border-b border-gray-200">
            {mockMetrics.map((rate, index) => (
              <div key={index} className="flex flex-col items-center w-8">
                <div
                  style={{ height: `${rate}%` }}
                  className={`w-full rounded-t-lg transition-all duration-500 shadow-md transform hover:scale-y-105 ${rate > 80 ? 'bg-teal-500' : rate > 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                ></div>
                <span className="text-xs text-gray-500 mt-1">{index === 6 ? 'Today' : `D-${6-index}`}</span>
              </div>
            ))}
          </div>
          <p className="text-sm text-center text-gray-500 mt-2 italic">Engagement trend for the last week.</p>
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

          <p className="text-xs text-gray-500 mt-4 pt-2 border-t border-gray-100">
            User Headphone Battery: <strong>{userProfile.headphoneBatteryPct}%</strong> (Low battery triggers automated charging reminders.)
          </p>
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
    </div>
  );
}

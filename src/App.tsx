import React, { useState, useReducer, useCallback, useEffect } from 'react'
import { Routes, Route, Link, useNavigate } from 'react-router-dom'
import './App.css'
import Character, { type CharacterMode } from './components/Character'
import { Button } from '@/components/ui/button'
import NewEvent from '@/pages/NewEvent'
import CallContact from '@/pages/CallContact'
import CompletedLog from '@/pages/CompletedLog'
import UpcomingTasks from '@/pages/UpcomingTasks'
import GuardianDashboard from '@/pages/GuardianDashboard'
import GuardianSettings from '@/pages/GuardianSettings'

const frames = {
  idle: '/character-1.png', // mouth closed
  speaking: ['/character-2.png', '/character-3.png'], // loop between these
  thinking: '/character-4.png',
}

// --- Configuration & Utility Functions ---
const API_ENDPOINT = "https://mockapi.example.com/dementia-assistant/data/global";
const BATTERY_THRESHOLD = 20; // % threshold for charging reminder
const MAX_RETRIES = 5;
const ACCENT_COLOR = '#b7f0ba'; // Primary Accent Color (light green)
const ACCENT_HOVER_COLOR = '#a7e0a9'; // Slightly darker for hover states
const DARK_ACCENT_COLOR = '#558B2F'; // Darker green for text/strong elements
const MEDIUM_ACCENT_COLOR = '#8BC34A'; // Medium green for borders/secondary elements

// Global state structure reflecting the single data document managed by the PATCH endpoint
const initialAppState = {
  // Family/Guardian Settings
  familySettings: {
    defaultVoice: 'Charon (Informative)',
    aiName: 'Iris',
    users: ['William Tang (Guardian)', 'Vincent Tseng (Family)'],
    audioLog: [
      { id: 1, type: 'System', timestamp: new Date(Date.now() - 3600000).toLocaleString(), message: 'App initialized and configuration loaded.' },
      { id: 2, type: 'AI', timestamp: new Date(Date.now() - 1800000).toLocaleString(), message: 'Scheduled daily medication reminder.' },
      { id: 3, type: 'User', timestamp: new Date().toLocaleString(), message: 'Alice requested: "What is my next task?"' },
    ],
  },
  // User Profile
  userProfile: {
    name: 'Alice Johnson',
    emergencyContact: 'Jane Doe',
    isLoggedIn: false,
    lockCode: '1234', 
    headphoneBatteryPct: 20,
  },
  // Global Events (shared by AI and Users)
  events: [
    { id: 'e1', title: 'Doctor Appointment', dueDate: '2025-10-21', priority: 'High', category: 'Appointment', voice: 'Charon (Informative)', isAI: false, isCompleted: false },
    { id: 'e2', title: 'Call John Smith', dueDate: '2025-10-20', priority: 'Medium', category: 'Social', voice: 'Puck (Upbeat)', isAI: false, isCompleted: false },
  ],
};

// --- API Simulation Hook with Single PATCH Endpoint and Exponential Backoff ---
const useAPI = (appData: any, dispatch: any) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const patchData = useCallback(async (dataToPatch: any, retries = 0) => {
    setIsLoading(true);
    setError(null);
    setMessage('');

    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      if (Math.random() < 0.2 && retries < MAX_RETRIES - 1) {
        throw new Error("Simulated temporary network error.");
      }

      console.log(`[API] Attempt ${retries + 1}: Sending PATCH request to ${API_ENDPOINT}`);
      const newAppData = { ...appData, ...dataToPatch };

      dispatch({ type: 'SYNC_STATE', payload: newAppData });
      setMessage('Settings saved!');

    } catch (err) {
      if (retries < MAX_RETRIES) {
        const delay = Math.pow(2, retries) * 1000;
        console.warn(`[API] Failed attempt ${retries + 1}. Retrying in ${delay / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        await patchData(dataToPatch, retries + 1); 
      } else {
        setError(`Failed to save data after ${MAX_RETRIES} attempts. Please check your connection.`);
        console.error('[API] Max retries reached:', err);
      }
    } finally {
      if (retries === 0 || retries === MAX_RETRIES) {
        setIsLoading(false);
      }
      setTimeout(() => setMessage(''), 3000); 
    }
  }, [appData, dispatch]);

  return { patchData, isLoading, error, message };
};

// --- State Management (useReducer) ---
const appReducer = (state: any, action: any) => {
  switch (action.type) {
    case 'SYNC_STATE':
      return action.payload;
    case 'UPDATE_PROFILE':
      return { ...state, userProfile: { ...state.userProfile, ...action.payload } };
    case 'UPDATE_SETTINGS':
      return { ...state, familySettings: { ...state.familySettings, ...action.payload } };
    case 'ADD_EVENT':
      return { ...state, events: [...state.events, { ...action.payload, id: 'e' + Date.now() }] };
    case 'TOGGLE_COMPLETE_EVENT':
      return {
        ...state,
        events: state.events.map((e: any) =>
          e.id === action.payload ? { ...e, isCompleted: !e.isCompleted } : e
        ),
      };
    default:
      return state;
  }
};

const useAppState = () => {
  const [state, dispatch] = useReducer(appReducer, initialAppState);
  const { patchData, isLoading, error, message } = useAPI(state, dispatch);

  // Effect to handle AI-Scheduled Reminders (Headphone Charging)
  useEffect(() => {
    const { headphoneBatteryPct } = state.userProfile;
    const isReminderNeeded = headphoneBatteryPct <= BATTERY_THRESHOLD &&
      !state.events.some((e: any) => e.isAI && e.title.includes('Charge Headphone') && !e.isCompleted);

    if (isReminderNeeded) {
      const reminderEvent = {
        id: 'ai-' + Date.now(),
        title: 'Charge Headphone',
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 2).toISOString().substring(0, 10), 
        priority: 'High',
        category: 'Reminder',
        voice: state.familySettings.defaultVoice,
        isAI: true,
        isCompleted: false,
      };

      const newEvents = [...state.events, reminderEvent];
      
      dispatch({ type: 'ADD_EVENT', payload: reminderEvent });
      patchData({ events: newEvents });

      dispatch({ type: 'UPDATE_PROFILE', payload: { headphoneBatteryPct: headphoneBatteryPct - 5 } });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.userProfile.headphoneBatteryPct, state.events.length, state.familySettings.defaultVoice]); 

  return { state, dispatch, patchData, isLoading, error, message };
};

function Home({ togglePage }: { togglePage: (page: string) => void }) {
  const [mode, setMode] = useState<CharacterMode>('idle')
  const [batteryLevel, setBatteryLevel] = useState(20) // Mock battery level
  const [showBatteryAlert, setShowBatteryAlert] = useState(false)
  
  function triggerSpeak(ms = 1200) {
    setMode('speaking')
    window.setTimeout(() => setMode('idle'), ms)
  }
  function triggerThinking(ms = 800) {
    setMode('thinking')
    window.setTimeout(() => setMode('idle'), ms)
  }

  // Simulate battery drain and charging alerts
  useEffect(() => {
    const interval = setInterval(() => {
      if (batteryLevel > 0 && Math.random() < 0.1) {
        setBatteryLevel(prev => {
          const newLevel = Math.max(0, prev - 1)
          if (newLevel <= 20 && !showBatteryAlert) {
            setShowBatteryAlert(true)
            setTimeout(() => setShowBatteryAlert(false), 5000)
          }
          return newLevel
        })
      }
    }, 10000) // Check every 10 seconds

    return () => clearInterval(interval)
  }, [batteryLevel, showBatteryAlert])

  // Add charging simulation when battery is low
  const simulateCharging = () => {
    // Start charging from 20%
    setBatteryLevel(20)
    
    const chargeInterval = setInterval(() => {
      setBatteryLevel(prev => {
        const newLevel = Math.min(100, prev + 5)
        if (newLevel >= 100) {
          clearInterval(chargeInterval)
          return 100
        }
        return newLevel
      })
    }, 100)
  }

  // Battery display component with interactiveness
  const BatteryDisplay = () => {
    const [isHovered, setIsHovered] = useState(false)
    const [showDetails, setShowDetails] = useState(false)

    const getBatteryColor = () => {
      if (batteryLevel > 50) return '#4ade80'
      if (batteryLevel > 20) return '#f59e0b'
      return '#ef4444'
    }

    const getBatteryStatus = () => {
      if (batteryLevel > 50) return 'Good'
      if (batteryLevel > 20) return 'Low'
      return 'Critical'
    }

    return (
      <div 
        className="absolute top-4 right-4 bg-white rounded-lg p-3 shadow-md border cursor-pointer transition-all duration-200 hover:shadow-lg"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => setShowDetails(!showDetails)}
      >
        <div className="flex items-center space-x-2">
          <div className="text-xs font-semibold text-gray-600">Headphone Battery</div>
          <div className="flex items-center space-x-1">
            <div className="w-10 h-5 border border-gray-300 rounded-sm relative overflow-hidden">
              <div 
                className="h-full rounded-sm transition-all duration-500"
                style={{ 
                  width: `${batteryLevel}%`,
                  backgroundColor: getBatteryColor()
                }}
              />
              {isHovered && (
                <div className="absolute inset-0 bg-white bg-opacity-20 animate-pulse"></div>
              )}
            </div>
            <span className={`text-xs font-bold transition-colors duration-200 ${batteryLevel <= 20 ? 'text-red-600' : 'text-gray-700'}`}>
              {batteryLevel === 100 ? '🔋' : `${batteryLevel}%`}
            </span>
          </div>
          {batteryLevel <= 20 && (
            <div className="text-xs text-red-600 font-bold animate-pulse">⚠️</div>
          )}
        </div>
        
        {showDetails && (
          <div className="mt-2 p-2 bg-gray-50 rounded border-t">
            <div className="text-xs text-gray-600">
              <div className="font-semibold">Status: {getBatteryStatus()}</div>
              <div className="mt-1">
                {batteryLevel > 50 && "Your headphones are well charged!"}
                {batteryLevel <= 50 && batteryLevel > 20 && "Consider charging soon."}
                {batteryLevel <= 20 && "Please charge immediately!"}
              </div>
              {batteryLevel < 100 && (
                <button
                  onClick={simulateCharging}
                  className="mt-2 w-full bg-green-600 hover:bg-green-700 text-white text-xs font-bold py-1 px-2 rounded transition-colors duration-200"
                >
                  🔌 Simulate Charging
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Battery alert component
  const BatteryAlert = () => {
    if (!showBatteryAlert) return null
    
    return (
      <div className="absolute top-16 right-4 bg-red-100 border border-red-300 rounded-lg p-3 shadow-lg z-20 max-w-xs">
        <div className="flex items-center space-x-2">
          <div className="text-red-600 text-lg">⚠️</div>
          <div>
            <p className="text-red-800 font-semibold text-sm">Low Battery!</p>
            <p className="text-red-600 text-xs">Please charge your headphones soon.</p>
          </div>
        </div>
      </div>
    )
  }

  // Back button component
  const BackButton = () => (
    <button
      onClick={() => togglePage('Auth')}
      className="absolute top-4 left-4 bg-white rounded-lg p-2 shadow-md border hover:bg-gray-50 transition duration-150"
      aria-label="Back to main menu"
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-gray-600">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
      </svg>
    </button>
  )

  return (
    <div className="phone relative">
      <BackButton />
      <BatteryDisplay />
      <BatteryAlert />
      <div className="top-half">
        <Character frames={frames} mode={mode} fps={8} />
      </div>
      <div className="bottom-half">
        <div className="grid">
          <Button asChild onClick={() => { triggerThinking(); triggerSpeak(1400) }} className="w-full h-16 text-lg rounded-xl">
            <Link to="/new">New Event</Link>
          </Button>
          <Button asChild onClick={() => { triggerThinking(); triggerSpeak(1200) }} className="w-full h-16 text-lg rounded-xl">
            <Link to="/call">Call Contact</Link>
          </Button>
          <Button asChild onClick={() => { triggerThinking(); triggerSpeak(1200) }} className="w-full h-16 text-lg rounded-xl">
            <Link to="/completed">Completed Log</Link>
          </Button>
          <Button asChild onClick={() => { triggerThinking(); triggerSpeak(1200) }} className="w-full h-16 text-lg rounded-xl">
            <Link to="/upcoming">Upcoming Tasks</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

// --- Authentication/Profile Selection Component ---
function AuthScreen({ state, togglePage }: { state: any, togglePage: (page: string) => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6" style={{ backgroundColor: DARK_ACCENT_COLOR }}>
      <h1 className="text-5xl font-extrabold mb-10 text-white tracking-wider">Memento</h1>
      <p className="text-sm text-white mb-6">Select User Profile</p>
      <button 
        onClick={() => togglePage('UserHome')} 
        className="w-full max-w-sm p-4 mb-4 text-white text-xl font-bold rounded-xl shadow-lg transition duration-150"
        style={{ backgroundColor: MEDIUM_ACCENT_COLOR }}
        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = ACCENT_COLOR}
        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = MEDIUM_ACCENT_COLOR}
      >
        I am the User
      </button>
      <button 
        onClick={() => togglePage('GuardianDashboard')} 
        className="w-full max-w-sm p-4 text-gray-900 text-xl font-bold rounded-xl shadow-lg transition duration-150"
        style={{ backgroundColor: ACCENT_COLOR }}
        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = ACCENT_HOVER_COLOR}
        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = ACCENT_COLOR}
      >
        I am a Guardian
      </button>
    </div>
  );
}

// --- Toast Component ---
const Toast = ({ message, type }: { message: string | null, type: 'error' | 'success' }) => {
  if (!message) return null;
  const color = type === 'error' ? 'bg-red-500' : 'bg-green-500';
  return (
    <div className={`fixed bottom-4 left-1/2 transform -translate-x-1/2 p-3 rounded-xl shadow-xl text-white z-50 transition-all ${color}`}>
      {message}
    </div>
  );
};

// --- Main App Component with State Management ---
export default function App() {
  const { state, dispatch, patchData, isLoading, error, message } = useAppState();
  const [currentPage, setCurrentPage] = useState('Auth');

  const togglePage = (page: string) => setCurrentPage(page);

  // Route based on current page
  if (currentPage === 'Auth') {
    return <AuthScreen state={state} togglePage={togglePage} />;
  }

  if (currentPage === 'GuardianDashboard') {
    return (
      <div className="min-h-screen flex justify-center bg-gray-200">
        <div className="w-full max-w-md bg-white shadow-2xl overflow-y-auto">
          <GuardianDashboard 
            state={state} 
            dispatch={dispatch} 
            patchData={patchData} 
            togglePage={togglePage}
            isLoading={isLoading}
            error={error}
            message={message}
          />
          <Toast message={error || message} type={error ? 'error' : 'success'} />
        </div>
      </div>
    );
  }

  if (currentPage === 'GuardianSettings') {
    return (
      <div className="min-h-screen flex justify-center bg-gray-200">
        <div className="w-full max-w-md bg-white shadow-2xl overflow-y-auto">
          <GuardianSettings 
            state={state} 
            dispatch={dispatch} 
            patchData={patchData} 
            togglePage={togglePage}
            isLoading={isLoading}
            error={error}
            message={message}
          />
          <Toast message={error || message} type={error ? 'error' : 'success'} />
        </div>
      </div>
    );
  }

  // User interface routes
  if (currentPage === 'UserHome') {
  return (
    <Routes>
        <Route path="/" element={<Home togglePage={togglePage} />} />
      <Route path="/new" element={<NewEvent />} />
      <Route path="/call" element={<CallContact />} />
      <Route path="/completed" element={<CompletedLog />} />
      <Route path="/upcoming" element={<UpcomingTasks />} />
    </Routes>
  )
  }

  // Default to Auth screen
  return <AuthScreen state={state} togglePage={togglePage} />
}

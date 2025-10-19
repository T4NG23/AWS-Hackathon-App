import { Routes, Route, Link } from 'react-router-dom'
import './App.css'
import Character, { type CharacterMode } from './components/Character'
import { Button } from '@/components/ui/button'
import NewEvent from '@/pages/NewEvent'
import CallContact from '@/pages/CallContact'
import CompletedLog from '@/pages/CompletedLog'
import UpcomingTasks from '@/pages/UpcomingTasks'

const frames = {
  idle: '/character-1.png', // mouth closed
  speaking: ['/character-2.png', '/character-3.png'], // loop between these
  thinking: '/character-4.png',
}

import { useState } from 'react'

function Home() {
  const [mode, setMode] = useState<CharacterMode>('idle')
  function triggerSpeak(ms = 1200) {
    setMode('speaking')
    window.setTimeout(() => setMode('idle'), ms)
  }
  function triggerThinking(ms = 800) {
    setMode('thinking')
    window.setTimeout(() => setMode('idle'), ms)
  }
  return (
    <div className="phone">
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

// pages imported above

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/new" element={<NewEvent />} />
      <Route path="/call" element={<CallContact />} />
      <Route path="/completed" element={<CompletedLog />} />
      <Route path="/upcoming" element={<UpcomingTasks />} />
    </Routes>
  )
}

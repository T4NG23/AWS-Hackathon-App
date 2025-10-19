import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Constants from the original GuardingSettings
const ACCENT_COLOR = '#b7f0ba';
const ACCENT_HOVER_COLOR = '#a7e0a9';
const DARK_ACCENT_COLOR = '#558B2F';
const MEDIUM_ACCENT_COLOR = '#8BC34A';

interface GuardianSettingsProps {
  state: any;
  dispatch: any;
  patchData: any;
  togglePage: (page: string) => void;
  isLoading: boolean;
  error: string | null;
  message: string;
}

export default function GuardianSettings({ state, dispatch, patchData, togglePage, isLoading, error, message }: GuardianSettingsProps) {
  const [localSettings, setLocalSettings] = useState(state.familySettings);

  useEffect(() => {
    setLocalSettings(state.familySettings);
  }, [state.familySettings]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setLocalSettings(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch({ type: 'UPDATE_SETTINGS', payload: localSettings });
    // Patch only the updated AI configuration fields
    const updatedSettings = {
      aiName: localSettings.aiName,
      defaultVoice: localSettings.defaultVoice
    };
    patchData({ familySettings: updatedSettings });
  };
  
  const availableVoices = ['Zephyr (Bright)', 'Puck (Upbeat)', 'Charon (Informative)', 'Kore (Firm)'];
  const audioLogs = state.familySettings.audioLog;

  return (
    <div className="p-6 bg-white min-h-screen font-sans">
      <h1 className="text-4xl font-black mb-6" style={{ color: DARK_ACCENT_COLOR }}>Settings</h1>

      <Button
        onClick={() => togglePage('GuardianDashboard')}
        className="mb-6 p-2 bg-white hover:bg-gray-100 rounded-lg text-gray-600 font-bold transition duration-150 flex items-center shadow-sm border border-gray-300"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 mr-1">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
        </svg>
        Back to Dashboard
      </Button>

      {/* AI Assistant Configuration */}
      <Card className="mb-6 border-l-4" style={{ borderLeftColor: MEDIUM_ACCENT_COLOR }}>
        <CardHeader>
          <CardTitle>AI Assistant Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-6 pt-2">
            <div className="space-y-1">
              <Label htmlFor="aiName">Assistant Name</Label>
              <Input 
                name="aiName" 
                value={localSettings.aiName} 
                onChange={handleChange} 
                className="w-full p-3 border border-gray-300 rounded-lg transition duration-150"
                style={{ 
                  focusRingColor: MEDIUM_ACCENT_COLOR,
                  focusBorderColor: MEDIUM_ACCENT_COLOR 
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="defaultVoice">Default Reminder Voice</Label>
              <select 
                name="defaultVoice" 
                value={localSettings.defaultVoice} 
                onChange={handleChange} 
                className="w-full p-3 border border-gray-300 rounded-lg appearance-none bg-white transition duration-150"
              >
                {availableVoices.map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>

            <div className="pt-4">
              <Button 
                type="submit" 
                disabled={isLoading} 
                className={`w-full p-3 text-gray-900 rounded-lg font-extrabold transition duration-150 shadow-lg ${isLoading ? 'bg-gray-400' : ''}`}
                style={{ 
                  backgroundColor: isLoading ? undefined : ACCENT_COLOR,
                  hoverBackgroundColor: isLoading ? undefined : ACCENT_HOVER_COLOR 
                }}
              >
                {isLoading ? 'Saving Changes...' : 'Save AI Preferences'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      
      {/* Audio Logs Section */}
      <Card className="mt-8 border-l-4 border-gray-400">
        <CardHeader>
          <CardTitle>Audio & System Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className='max-h-60 overflow-y-auto space-y-2'>
            {audioLogs.map((log: any) => (
              <div key={log.id} className="text-xs p-2 rounded-lg bg-gray-50 border border-gray-100">
                <span className={`font-semibold ${log.type === 'AI' ? 'text-green-700' : 'text-gray-700'}`}>
                  {log.type}
                </span>
                <span className="text-gray-500 ml-2 italic">({log.timestamp})</span>
                <p className="mt-0.5 text-gray-800">{log.message}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-4 pt-2 border-t border-gray-100 italic">
            This log records system events and user interactions with the AI assistant.
          </p>
        </CardContent>
      </Card>

      <Card className="mt-8 border-l-4 border-gray-400">
        <CardHeader>
          <CardTitle>Guardian Information</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 space-y-2">
            <span className='block font-medium'>Current Guardians:</span> 
            <span className='block'>{state.familySettings.users.join(' | ')}</span>
            <span className='block text-xs italic mt-2'>Note: Guardian management is handled via the secure web portal.</span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

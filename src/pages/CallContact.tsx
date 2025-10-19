import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { getEmergencyContact, setEmergencyContact, type EmergencyContact } from '@/lib/storage'
import { useNavigate } from 'react-router-dom'

export default function CallContact() {
  const navigate = useNavigate()
  const [contact, setContact] = useState<EmergencyContact | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [isCalling, setIsCalling] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const existing = getEmergencyContact()
    setContact(existing)
    if (existing) {
      setName(existing.name)
      setPhone(existing.phone)
    }
  }, [])

  function save() {
    if (!name.trim() || !phone.trim()) return
    setIsSaving(true)
    // Simulate saving
    setTimeout(() => {
      const updated = { name: name.trim(), phone: phone.trim() }
      setEmergencyContact(updated)
      setContact(updated)
      setIsSaving(false)
    }, 1000)
  }

  function handleCall() {
    if (!contact?.phone) return
    setIsCalling(true)
    // Simulate call initiation
    setTimeout(() => {
      window.location.href = `tel:${contact.phone.replace(/\D/g, '')}`
      setIsCalling(false)
    }, 500)
  }

  const telHref = contact?.phone ? `tel:${contact.phone.replace(/\D/g, '')}` : undefined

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
          <CardTitle className="text-xl font-bold text-center">Emergency Contact</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-base font-semibold block">Contact Name</Label>
            <Input 
              id="name" 
              value={name} 
              onChange={e => setName(e.target.value)} 
              className="text-base p-3 h-12 w-full"
              placeholder="e.g., Jane Doe, Doctor Smith"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone" className="text-base font-semibold block">Phone Number</Label>
            <Input 
              id="phone" 
              inputMode="tel" 
              value={phone} 
              onChange={e => setPhone(e.target.value)} 
              placeholder="(555) 123-4567" 
              className="text-base p-3 h-12 w-full"
            />
          </div>
          
          {/* Emergency Call Button */}
          {contact?.phone && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-center text-red-800 font-semibold mb-3">Emergency Contact Ready</p>
              <Button 
                onClick={handleCall}
                disabled={isCalling}
                className="w-full h-16 text-xl font-bold bg-red-600 hover:bg-red-700 text-white"
              >
                {isCalling ? 'Calling...' : `📞 Call ${contact.name}`}
              </Button>
            </div>
          )}

          <div className="flex gap-3">
            <Button 
              onClick={save} 
              className="flex-1 h-14 text-base font-bold bg-green-600 hover:bg-green-700"
              disabled={isSaving}
            >
              {isSaving ? 'Saving...' : 'Save Contact'}
            </Button>
            <Button 
              onClick={() => navigate('/')}
              className="flex-1 h-14 text-base font-bold"
              variant="secondary"
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}



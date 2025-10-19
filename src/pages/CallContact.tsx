import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { getEmergencyContact, setEmergencyContact, type EmergencyContact } from '@/lib/storage'

export default function CallContact() {
  const [contact, setContact] = useState<EmergencyContact | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')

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
    const updated = { name: name.trim(), phone: phone.trim() }
    setEmergencyContact(updated)
    setContact(updated)
  }

  const telHref = contact?.phone ? `tel:${contact.phone.replace(/\D/g, '')}` : undefined

  return (
    <div className="screen">
      <Card>
        <CardHeader>
          <CardTitle>Emergency Contact</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(555) 123-4567" />
          </div>
          <div className="flex gap-2">
            <Button onClick={save} className="flex-1">Save</Button>
            <Button asChild disabled={!telHref} className="flex-1">
              <a href={telHref}>Call</a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}



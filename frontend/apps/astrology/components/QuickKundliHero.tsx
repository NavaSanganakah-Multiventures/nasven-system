'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Calendar, Clock, MapPin, Sparkles } from 'lucide-react';
import { POPULAR_CITIES, type CityLocation } from './CitySearchInput';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Field, Input, Select } from './ui/Field';

export default function QuickKundliHero() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [dob, setDob] = useState('1995-01-01');
  const [tob, setTob] = useState('10:30');
  const [city, setCity] = useState<CityLocation>(POPULAR_CITIES[0]); // New Delhi

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = new URLSearchParams({
      name: name.trim() || 'जातक',
      dob,
      tob,
      lat: String(city.lat),
      lon: String(city.lon),
      tz: String(city.tz),
    });
    router.push(`/tools/astro?${query.toString()}`);
  };

  return (
    <Card className="mx-auto w-full max-w-xl p-5 text-left shadow-2xl sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/25 bg-accent/15 text-sm font-bold text-accent"
          >
            🕉️
          </span>
          <h2 className="text-sm font-bold text-foreground sm:text-base">
            निःशुल्क जन्मपत्रिका व कुण्डली निर्माण
          </h2>
        </div>
        <Badge tone="success">तत्काल फलित</Badge>
      </div>

      <form action="#" onSubmit={handleSubmit} className="space-y-3.5">
        <Field label="जातक का नाम" htmlFor="quick-name" hint="वैकल्पिक — खाली छोड़ने पर ‘जातक’ उपयोग होगा।">
          <Input
            id="quick-name"
            type="text"
            placeholder="नाम दर्ज करें"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="जन्म तिथि" htmlFor="quick-dob">
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-accent"
                aria-hidden="true"
              />
              <Input
                id="quick-dob"
                type="date"
                required
                value={dob}
                onChange={(event) => setDob(event.target.value)}
                className="pl-9"
              />
            </div>
          </Field>

          <Field label="जन्म समय" htmlFor="quick-tob">
            <div className="relative">
              <Clock
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-accent"
                aria-hidden="true"
              />
              <Input
                id="quick-tob"
                type="time"
                required
                value={tob}
                onChange={(event) => setTob(event.target.value)}
                className="pl-9"
              />
            </div>
          </Field>
        </div>

        <Field label="जन्म स्थान" htmlFor="quick-city">
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-accent"
              aria-hidden="true"
            />
            <Select
              id="quick-city"
              value={city.name}
              onChange={(event) => {
                const found = POPULAR_CITIES.find((item) => item.name === event.target.value);
                if (found) setCity(found);
              }}
              className="pl-9"
            >
              {POPULAR_CITIES.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.nameHindi} ({item.name})
                </option>
              ))}
            </Select>
          </div>
        </Field>

        <Button type="submit" size="lg" className="mt-2 w-full">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          सम्पूर्ण कुण्डली देखें (Free Kundli)
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </Card>
  );
}

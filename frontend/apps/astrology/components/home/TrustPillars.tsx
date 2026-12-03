import { Lock, Orbit, Server } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { SectionHeading } from '@/components/ui/SectionHeading';

const PILLARS = [
  {
    icon: Server,
    title: 'संप्रभु डेटा व पोर्टेबल स्थापत्य',
    body: 'संपूर्ण API व PostgreSQL हमारे स्वामित्व वाले संप्रभु डेटाबेस पर संचालित हैं। डेटा सुरक्षा और गोपनीयता पूर्णतः सुरक्षित है।',
    tone: 'text-accent',
  },
  {
    icon: Orbit,
    title: 'दृक्-गणित व सूर्य-सिद्धांत परिशुद्धता',
    body: 'ग्रह स्पष्ट, मंदोच्च, पात (राहु-केतु) और भाव संधियों की गणना खगोलीय शुद्धता के साथ निष्पादित होती है।',
    tone: 'text-violet-600 dark:text-violet-300',
  },
  {
    icon: Lock,
    title: 'एकीकृत सिंगल साइन-ऑन (SSO)',
    body: 'यज्ञ आश्रम, कॉर्पोरेट सेवाओं और ज्योतिष के बीच एक ही सुरक्षित पहचान। एक खाते से सभी सेवाओं का निर्बाध उपयोग।',
    tone: 'text-emerald-600 dark:text-emerald-300',
  },
];

export default function TrustPillars() {
  return (
    <section aria-labelledby="trust-heading" className="space-y-6">
      <SectionHeading
        eyebrow="विश्वास व स्थापत्य"
        title={<span id="trust-heading">संप्रभु स्वदेशी तकनीक — शून्य परनिर्भरता</span>}
        description="हमारा डेटा, हमारा सर्वर, हमारा गणित। किसी भी विदेशी या तृतीय-पक्ष API पर कोई निर्भरता नहीं।"
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PILLARS.map((pillar) => (
          <Card key={pillar.title} className="space-y-2">
            <pillar.icon className={`h-6 w-6 ${pillar.tone}`} aria-hidden="true" />
            <h3 className="text-sm font-bold text-foreground">{pillar.title}</h3>
            <p className="text-xs leading-relaxed text-muted">{pillar.body}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

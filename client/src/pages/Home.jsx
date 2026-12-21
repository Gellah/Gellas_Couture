import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, X, Crown, Scissors, Shirt, Baby, Ruler, Sparkles, ArrowRight, Phone, Mail, MapPin, Clock, Camera, ThumbsUp, Music2, MessageCircle } from 'lucide-react';
import { useAuth, useData } from '../lib/context';
import { TrackForm } from './Auth';
import ThemeToggle from '../components/ThemeToggle';

const up = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.7 } };
const services = [
  [Crown, 'Bridal & occasion wear', 'Wedding gowns, aso ebi and evening pieces made for the day you will always remember.'],
  [Scissors, "Women's couture", 'Dresses, two-pieces and tailored separates cut to your figure.'],
  [Shirt, "Men's tailoring", 'Suits, kaftans, agbada and shirts with clean lines and a precise fit.'],
  [Baby, "Children's wear", 'Comfortable, beautiful pieces for little ones, with room to move.'],
  [Ruler, 'Fittings & alterations', 'Measurement sessions, fittings and adjustments until it sits just right.'],
  [Sparkles, 'Your own design', 'Bring a photo, a link or an idea. We turn the reference into a garment.'],
];
const steps = [
  ['Create your profile', 'Register and receive your personal client ID.'], ['Share your measurements', 'Enter them yourself or book a session with us.'],
  ['Show us the style', 'Upload references, choose fabric and colours.'], ['We craft it', 'Cutting, sewing, finishing and a quality check, tracked live.'],
  ['Fitting & delivery', 'Try it on, approve it, collect it or have it delivered.'],
];
const links = [['about', 'About'], ['work', 'Gallery'], ['services', 'Services'], ['process', 'Process'], ['track', 'Track order'], ['contact', 'Contact']];

const DressForm = () => (
  <svg viewBox="0 0 320 440" className="h-full w-full text-gold" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <motion.path initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.4, ease: 'easeInOut' }}
      d="M146 62c0-16 4-24 14-24s14 8 14 24c0 14 12 20 38 28 22 7 26 26 20 48-7 25-24 38-24 70 0 28 20 42 20 76H92c0-34 20-48 20-76 0-32-17-45-24-70-6-22-2-41 20-48 26-8 38-14 38-28ZM160 284v110M160 394l-52 28M160 394l52 28M160 394v32" />
    <motion.path initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, delay: 1 }} strokeDasharray="3 6" opacity=".55"
      d="M160 70v214M104 140c34 18 78 18 112 0M113 208c30 12 64 12 94 0" />
    <circle cx="160" cy="220" r="205" opacity=".12" />
  </svg>
);

function Section({ id, eyebrow, title, children }) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:py-28">
      <motion.div {...up} className="mb-12 max-w-2xl"><div className="eyebrow">{eyebrow}</div><h2 className="mt-3 text-4xl leading-tight sm:text-5xl">{title}</h2></motion.div>
      {children}
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const work = useData('/public/showcase').data?.items || [];
  const reviews = useData('/public/testimonials').data?.items || [];
  const s = useData('/public/settings').data?.settings || {};
  const home = user?.role === 'admin' ? '/admin' : '/dashboard';
  const contact = [[Phone, s.phone, s.phone && `tel:${s.phone}`], [Mail, s.email, s.email && `mailto:${s.email}`], [MapPin, s.address], [Clock, s.hours]].filter((x) => x[1]);
  const wa = s.whatsapp?.replace(/\D/g, '');
  const social = [[Camera, 'Instagram', s.instagram], [ThumbsUp, 'Facebook', s.facebook], [Music2, 'TikTok', s.tiktok], [MessageCircle, 'WhatsApp', wa && `https://wa.me/${wa}`]].filter((x) => x[2]);
  return (
    <div className="overflow-x-clip">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-line/70 bg-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <a href="#" className="font-display text-2xl italic text-gold">Gella's Couture</a>
          <nav className="hidden items-center gap-6 text-sm text-mute lg:flex">{links.map(([h, t]) => <a key={h} href={`#${h}`} className="transition hover:text-gold">{t}</a>)}</nav>
          <div className="hidden items-center gap-2 lg:flex">
            {user ? <Link to={home} className="btn-gold">My dashboard</Link> : <><Link to="/login" className="btn-line">Log in</Link><Link to="/register" className="btn-gold">Register</Link></>}
            <ThemeToggle className="ml-1" />
          </div>
          <div className="flex items-center gap-3 lg:hidden">
            <ThemeToggle className="!h-9 !w-9" />
            <button onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
        {open && (
          <motion.nav initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-1 border-t border-line bg-ink px-5 py-4 lg:hidden">
            {links.map(([h, t]) => <a key={h} href={`#${h}`} onClick={() => setOpen(false)} className="py-2.5 text-mute">{t}</a>)}
            {user ? <Link to={home} className="btn-gold mt-2">My dashboard</Link> : <div className="mt-2 grid grid-cols-2 gap-2"><Link to="/login" className="btn-line">Log in</Link><Link to="/register" className="btn-gold">Register</Link></div>}
          </motion.nav>
        )}
      </header>

      <div className="mx-auto grid min-h-[100svh] max-w-6xl items-center gap-10 px-5 pb-16 pt-28 lg:grid-cols-[1.15fr_.85fr]">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
          <div className="eyebrow">Bespoke fashion atelier</div>
          <h1 className="mt-5 text-6xl leading-[0.95] sm:text-8xl">Gella's <span className="block italic text-gold">Couture</span></h1>
          <p className="mt-7 max-w-md font-display text-2xl italic text-ivory/90 sm:text-3xl">{s.tagline || 'Cut for your body. Finished for your story.'}</p>
          <p className="mt-4 max-w-md text-mute">Made-to-measure clothing for women, men and children, from the first sketch to the final fitting.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to={user ? home : '/register'} className="btn-gold !px-7 !py-3">Get Started <ArrowRight className="h-4 w-4" /></Link>
            {!user && <Link to="/register" className="btn-line !px-7 !py-3">Register</Link>}
          </div>
        </motion.div>
        <div className="relative mx-auto aspect-[3/4] w-full max-w-sm">
          {work[0]?.image?.url
            ? <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={work[0].image.url} alt={work[0].title} className="h-full w-full rounded-t-full border border-gold/30 object-cover" />
            : <div className="h-full w-full overflow-hidden rounded-t-full border border-line bg-coal p-10"><DressForm /></div>}
        </div>
      </div>

      <div className="border-y border-line bg-coal">
        <Section id="about" eyebrow="About us" title={<>Every garment begins with <span className="italic text-gold">a person</span></>}>
          <motion.div {...up} className="grid gap-10 lg:grid-cols-2">
            <p className="whitespace-pre-line text-lg leading-relaxed text-mute">{s.about || "Gella's Couture is a bespoke fashion house built on patient craftsmanship. We take the time to learn how you move, what you love and where you will wear the piece, then cut and finish it by hand so that it could belong to nobody else."}</p>
            <div className="grid grid-cols-2 gap-3">{[['Made to measure', 'No standard sizes'], ['Ten tracked stages', 'You always know where it is'], ['Private fittings', 'At a time you choose'], ['Your history, kept', 'Re-order without starting over']].map(([a, b]) => (
              <div key={a} className="rounded-2xl border border-line bg-ink p-5"><div className="font-display text-2xl text-gold">{a}</div><div className="mt-1 text-xs text-mute">{b}</div></div>))}</div>
          </motion.div>
        </Section>
      </div>

      <Section id="work" eyebrow="Featured designs" title="Previous creations">
        {work.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{work.map((w) => (
            <motion.figure {...up} key={w._id} className="group overflow-hidden rounded-2xl border border-line bg-coal">
              <div className="aspect-[3/4] overflow-hidden"><img src={w.image?.url} alt={w.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /></div>
              <figcaption className="p-4">{w.category && <div className="eyebrow">{w.category}</div>}<div className="mt-1 font-display text-2xl">{w.title}</div>{w.description && <p className="mt-1 text-sm text-mute">{w.description}</p>}</figcaption>
            </motion.figure>))}</div>
        ) : (
          <motion.div {...up} className="rounded-2xl border border-dashed border-line px-6 py-16 text-center"><p className="font-display text-3xl italic">A new collection is on the cutting table</p><p className="mt-2 text-sm text-mute">Our latest creations will appear here soon.</p></motion.div>
        )}
      </Section>

      <div className="border-y border-line bg-coal">
        <Section id="services" eyebrow="Services" title="What we make for you">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{services.map(([Icon, t, d]) => (
            <motion.div {...up} key={t} className="rounded-2xl border border-line bg-ink p-7 transition-colors duration-300 hover:border-gold/50">
              <Icon className="h-7 w-7 text-gold" strokeWidth={1.2} /><h3 className="mt-5 text-2xl">{t}</h3><p className="mt-2 text-sm text-mute">{d}</p>
            </motion.div>))}</div>
        </Section>
      </div>

      <Section id="process" eyebrow="How it works" title="From first idea to final stitch">
        <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">{steps.map(([t, d], i) => (
          <motion.li {...up} key={t} className="border-t border-gold/40 pt-5"><div className="font-display text-5xl italic text-gold">0{i + 1}</div><h3 className="mt-3 text-2xl">{t}</h3><p className="mt-2 text-sm text-mute">{d}</p></motion.li>))}</ol>
      </Section>

      {reviews.length > 0 && (
        <div className="border-t border-line bg-coal">
          <Section id="testimonials" eyebrow="Kind words" title="From our clients">
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{reviews.map((r) => (
              <motion.blockquote {...up} key={r._id} className="rounded-2xl border border-line bg-ink p-7"><p className="font-display text-2xl italic leading-snug">{r.quote}</p><footer className="mt-5 text-sm text-gold">{r.name}{r.detail && <span className="block text-xs text-mute">{r.detail}</span>}</footer></motion.blockquote>))}</div>
          </Section>
        </div>
      )}

      <div className="border-t border-line">
        <Section id="track" eyebrow="Order tracking" title="Where is my outfit?">
          <TrackForm />
        </Section>
      </div>

      <footer id="contact" className="border-t border-line bg-coal">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-3">
          <div><div className="font-display text-3xl italic text-gold">Gella's Couture</div><p className="mt-3 max-w-xs text-sm text-mute">Bespoke fashion, crafted with care and finished by hand.</p></div>
          <div><div className="eyebrow">Contact</div>
            {contact.length ? <ul className="mt-4 space-y-3 text-sm">{contact.map(([Icon, t, href]) => <li key={t} className="flex gap-3"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />{href ? <a href={href} className="hover:text-gold">{t}</a> : t}</li>)}</ul>
              : <p className="mt-4 text-sm text-mute"><Link to="/register" className="link">Create an account</Link> to book an appointment with us.</p>}
            {social.length > 0 && <div className="mt-6 flex gap-3">{social.map(([Icon, name, href]) => <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} className="grid h-10 w-10 place-items-center rounded-full border border-line transition hover:border-gold hover:text-gold"><Icon className="h-4 w-4" /></a>)}</div>}
          </div>
          <div><div className="eyebrow">Explore</div><ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-mute">{links.slice(0, 5).map(([h, t]) => <li key={h}><a href={`#${h}`} className="hover:text-gold">{t}</a></li>)}<li><Link to="/login" className="hover:text-gold">Log in</Link></li></ul></div>
        </div>
        <div className="border-t border-line py-5 text-center text-xs text-mute">© {new Date().getFullYear()} Gella's Couture. All rights reserved.</div>
      </footer>
    </div>
  );
}

'use client';

import React, { useRef, useState, useEffect } from 'react';
import { CalendarDays, ChevronRight, Eye, FileText, UserRoundPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useLang } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { DEFAULT_EXTRACURRICULARS, DEFAULT_TEACHERS, HEADMASTER_NAME, findDefaultFacilityTranslation, mergeDefaultFacilities, orderExtracurriculars, SCHOOL_MISSIONS, SCHOOL_MISSIONS_EN, SCHOOL_VISION, SCHOOL_VISION_CONTEXT, SCHOOL_VISION_CONTEXT_EN, SCHOOL_VISION_EN, translateTeacherRole, type SchoolTeacher } from '@/lib/school-content';
import { findPrestasiInfoByImageUrl, PRESTASI_INFO } from '@/lib/prestasi-data';
import AchievementCard, { type AchievementCardProps } from './components/AchievementCard';

type VisitorAnalytics = {
  total_visits: number;
  today_visits: number;
};

type WeeklyVisitorStats = {
  daily: Record<string, number>;
  unique_visitors: number;
};

type HomeArticle = {
  id?: string;
  title: string;
  title_en?: string | null;
  category: string;
  category_en?: string | null;
  description: string;
  description_en?: string | null;
  image_url?: string | null;
  date_label?: string | null;
  date_label_en?: string | null;
};

type HomeActivity = {
  id?: string;
  name: string;
  name_en?: string | null;
  tag?: string;
  tag_en?: string | null;
  badge?: string;
  description: string;
  description_en?: string | null;
  image_url?: string | null;
};

type HomeFacility = {
  name: string;
  name_en?: string | null;
  description: string;
  description_en?: string | null;
  image_url?: string;
};

const toVisitorStats = (record: VisitorAnalytics) => ({
  total: Number(record.total_visits || 0),
  today: Number(record.today_visits || 0),
});

const isWeeklyVisitorStats = (value: unknown): value is WeeklyVisitorStats => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const stats = value as Record<string, unknown>;
  const daily = stats.daily;
  if (typeof daily !== 'object' || daily === null || Array.isArray(daily)) return false;
  if (typeof stats.unique_visitors !== 'number' || !Number.isSafeInteger(stats.unique_visitors) || stats.unique_visitors < 0) return false;
  return Object.values(daily).every((count) => typeof count === 'number' && Number.isSafeInteger(count) && count >= 0);
};

const getLastSevenDays = (locale: string) => {
  const todayParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const parts = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
  const today = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  const labelFormatter = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
  });

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - 6 + index);
    return { date: date.toISOString().slice(0, 10), label: labelFormatter.format(date) };
  });
};

const HEADMASTER_SPEECH_EN = `"Assalamu'alaikum Warahmatullahi Wabarakatuh, good morning and warm greetings to all of us.

Welcome to the official website of SMP Muhammadiyah Kembaran, a place for information, communication, and transparency for the entire community. In this digital era, we are committed to using technology to support learning that is innovative, safe, and character-building, so we can nurture a high-achieving generation.

Through this site, you can quickly and accurately access our academic programs, achievements, and school activities. We invite all teachers, students, parents, and alumni to keep working together for the advancement of education in this institution we love.

Thank you for your visit, and let us write achievements together for the bright future of our nation. Wassalamu'alaikum Warahmatullahi Wabarakatuh."`;

const glass =
  'border border-white/70 bg-white/45 shadow-[0_12px_36px_-26px_rgba(15,23,42,0.45)] backdrop-blur-2xl dark:border-white/10 dark:bg-white/[0.04]';
const statCard =
  'flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm transition-colors hover:border-blue-200 dark:border-white/10 dark:bg-white/5 dark:hover:border-sky-400/30';
const glassHover =
  'transition-colors duration-300 hover:bg-white/70 dark:hover:bg-white/[0.09]';

type HomePanelKey = 'visi' | 'misi';

function HomeAccordionPanel({
  id,
  number,
  title,
  open,
  onToggle,
  children,
}: {
  id: HomePanelKey;
  number: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <article
      className={`group/panel border backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-300 ${
        open
          ? 'border-white/80 bg-white/70 shadow-[0_24px_60px_-28px_rgba(30,64,175,0.35)] dark:border-white/20 dark:bg-white/[0.07] dark:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)]'
          : 'border-white/70 bg-white/45 shadow-[0_12px_36px_-26px_rgba(15,23,42,0.4)] hover:-translate-y-0.5 hover:bg-white/65 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20 dark:hover:bg-white/[0.07]'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        className="flex w-full items-center gap-5 px-6 py-7 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:px-8 sm:py-9"
      >
        <span className="font-mono text-sm font-semibold text-slate-400 dark:text-slate-500">{number}</span>
        <span className="flex-1 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-6xl">{title}</span>
        <span
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center border backdrop-blur transition-colors duration-300 ${
            open
              ? 'rotate-180 border-white/80 bg-white/80 text-slate-800 dark:border-white/25 dark:bg-white/15 dark:text-white'
              : 'border-white/70 bg-white/40 text-slate-600 group-hover/panel:bg-white/70 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:group-hover/panel:bg-white/10'
          }`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
        </span>
      </button>

      <div id={`${id}-panel`} className={`grid transition-all duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="space-y-4 border-t border-slate-300/40 px-6 pb-8 pt-6 sm:px-8 sm:pl-[4.5rem]">
            {children}
          </div>
        </div>
      </div>
    </article>
  );
}

function SectionHead({ label, title, desc, children }: { label: string; title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-10 flex flex-col justify-between gap-5 border-b border-slate-300/60 pb-6 dark:border-white/10 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500 dark:text-slate-400">{label}</p>
        <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-5xl">{title}</h2>
        {desc && <p className="mt-3 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-300">{desc}</p>}
      </div>
      {children}
    </header>
  );
}

function HomeSeeMoreCard({ href, label, className }: { href: string; label: string; className: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`group flex snap-start flex-col items-center justify-center gap-3 self-stretch border border-dashed border-slate-300/70 bg-white/45 p-5 text-center shadow-[0_12px_36px_-26px_rgba(15,23,42,0.45)] backdrop-blur-2xl transition-colors duration-300 hover:bg-white/70 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] ${className}`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-300/70 text-slate-700 transition-colors group-hover:bg-white dark:border-white/15 dark:text-white dark:group-hover:bg-white/10">
        <ChevronRight aria-hidden="true" className="h-6 w-6" />
      </span>
      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-700 dark:text-slate-200">
        {label}
      </span>
    </Link>
  );
}

export default function HomePage() {
  const { lang, t } = useLang();

  const pageRef = useRef<HTMLDivElement>(null);

  // State Membaca Langsung dari Supabase
  const [dbArticles, setDbArticles] = useState<HomeArticle[]>([]);
  const [dbAchievements, setDbAchievements] = useState<HomeArticle[]>([]);
  const [dbEkskuls, setDbEkskuls] = useState<HomeActivity[]>([]);
  const [dbFacilities, setDbFacilities] = useState<HomeFacility[]>([]);
  const [dbTeachers, setDbTeachers] = useState<SchoolTeacher[] | null>(null);
  const [openPanels, setOpenPanels] = useState<HomePanelKey[]>([]);
  const [dbStats, setDbStats] = useState({
    headmaster_name: HEADMASTER_NAME,
    speech: '',
    speech_en: '',
    photo_url: '/img/guru/Isti%20KS.jpg',
  });
  const [schoolStatsLoaded, setSchoolStatsLoaded] = useState(false);
  // Starts empty so demo values are never presented as real traffic.
  const [visitorStats, setVisitorStats] = useState({
    total: 0,
    today: 0,
  });
  const [weeklyVisitorStats, setWeeklyVisitorStats] = useState<WeeklyVisitorStats>({ daily: {}, unique_visitors: 0 });
  const [hasVisitorData, setHasVisitorData] = useState(false);
  const [hasWeeklyVisitorData, setHasWeeklyVisitorData] = useState(false);
  const speechText = lang === 'en'
    ? dbStats.speech_en || HEADMASTER_SPEECH_EN
    : dbStats.speech || 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Selamat datang di website resmi SMP Muhammadiyah Kembaran. Mari bersama mendukung pendidikan yang berkarakter, berprestasi, dan berkemajuan. Wassalamu’alaikum Warahmatullahi Wabarakatuh.';

  useEffect(() => {
    async function fetchData() {
      // 1. Berita (prestasi ditampilkan di halaman tersendiri)
      const { data: art } = await supabase.from('articles').select('*').order('created_at', { ascending: false });
      if (art) {
        setDbArticles(art.filter((article) => article.category !== 'Prestasi Siswa'));
        setDbAchievements(art.filter((article) => article.category === 'Prestasi Siswa'));
      }

      // 2. Ekskul
      const { data: eks } = await supabase.from('extracurriculars').select('*').order('created_at', { ascending: false });
      if (eks && eks.length > 0) setDbEkskuls(eks);

      // 3. Sarana
      const { data: fac } = await supabase.from('facilities').select('*');
      if (fac && fac.length > 0) setDbFacilities(fac);

      // 4. Guru
      const { data: teachers } = await supabase.from('teachers').select('*').order('sort_order').order('name');
      if (teachers) setDbTeachers(teachers);

    }
    fetchData();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchSchoolStats() {
      const { data, error } = await supabase.from('school_stats').select('*').limit(1).maybeSingle();
      if (cancelled) return;

      if (error) {
        console.error('Failed to load the headmaster welcome:', error);
      } else if (data) {
        setDbStats({
          headmaster_name: HEADMASTER_NAME,
          speech: data.headmaster_speech || '',
          speech_en: data.headmaster_speech_en || '',
          photo_url: data.headmaster_photo_url || '/img/guru/Isti%20KS.jpg',
        });
      }

      setSchoolStatsLoaded(true);
    }

    void fetchSchoolStats();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        window.location.replace('/admin/reset-password');
      }
    });

    const recoveryUrl = new URL(window.location.href);
    const hashParams = new URLSearchParams(recoveryUrl.hash.slice(1));
    if (recoveryUrl.searchParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery') {
      window.location.replace(`/admin/reset-password${recoveryUrl.search}${recoveryUrl.hash}`);
    }

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const loadWeeklyVisits = async () => {
      const { data, error } = await supabase.rpc('get_site_weekly_visits');
      if (error) {
        console.error('Failed to load the weekly visitor trend:', error);
        setHasWeeklyVisitorData(false);
        return;
      }
      if (!isWeeklyVisitorStats(data)) {
        console.error('Supabase returned an invalid weekly visitor trend:', data);
        setHasWeeklyVisitorData(false);
        return;
      }
      setWeeklyVisitorStats(data);
      setHasWeeklyVisitorData(true);
    };

    const loadCurrentAnalytics = async () => {
      const { data, error } = await supabase
        .from('site_analytics_realtime')
        .select('*')
        .eq('id', true)
        .maybeSingle();
      if (error) {
        console.error('Failed to load visitor statistics:', error);
      } else if (data) {
        setVisitorStats(toVisitorStats(data));
        setHasVisitorData(true);
      }
      await loadWeeklyVisits();
    };

    const channel = supabase
      .channel('site-analytics-home')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_analytics_realtime' }, (payload) => {
        const record = payload.new as unknown as VisitorAnalytics;
        if ('total_visits' in record) {
          setVisitorStats(toVisitorStats(record));
          setHasVisitorData(true);
          void loadWeeklyVisits();
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void loadCurrentAnalytics();
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    root.classList.add('has-reveal');

    const targets = root.querySelectorAll<HTMLElement>('[data-reveal]');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      targets.forEach((target) => target.classList.add('is-visible'));
      return () => root.classList.remove('has-reveal');
    }
    if (!('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'));
      return () => root.classList.remove('has-reveal');
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      root.classList.remove('has-reveal');
    };
  }, []);

  const defaultArticles = [
    { title: 'Pelatihan Guru dalam Pemanfaatan Kurikulum AI Digital', category: 'Kabar Pendidik', date_label: 'Juli 2026', description: 'Meningkatkan kompetensi tenaga pendidik dalam integrasi media kurikulum digital berkemajuan.', image_url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=600&auto=format&fit=crop&q=80' },
    { title: 'Kemah Akbar Kepanduan Hizbul Wathan Siswa Baru', category: 'Kegiatan Siswa', date_label: 'Juni 2026', description: 'Melatih ketangkasan, kemandirian, dan solidaritas sosial peserta didik di bumi perkemahan.', image_url: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=600&auto=format&fit=crop&q=80' },
  ];

  const displayEkskuls = orderExtracurriculars(dbEkskuls.length > 0 ? dbEkskuls : DEFAULT_EXTRACURRICULARS);
  const displayFacilities = mergeDefaultFacilities(dbFacilities);
  const displayArticles = dbArticles.length > 0 ? dbArticles : defaultArticles;
  const displayTeachers = dbTeachers ?? DEFAULT_TEACHERS;
  const staticAchievements: AchievementCardProps[] = Object.entries(PRESTASI_INFO).map(([file, info]) => ({
    imageUrl: `/img/prestasi/${encodeURIComponent(file)}`,
    imageAlt: `${t(info.title.id, info.title.en)} - ${t(info.name.id, info.name.en)}`,
    badge: t(info.badge.id, info.badge.en),
    title: t(info.title.id, info.title.en),
    event: t(info.event.id, info.event.en),
    participant: `${t(info.name.id, info.name.en)}${info.grade ? ` · ${t(`Kelas ${info.grade}`, `Grade ${info.grade}`)}` : ''}`,
    detail: info.detail ? t(info.detail.id, info.detail.en) : undefined,
  }));
  const displayAchievements: AchievementCardProps[] = dbAchievements.length > 0
    ? dbAchievements.map((achievement) => {
      const info = findPrestasiInfoByImageUrl(achievement.image_url);
      const title = lang === 'en'
        ? achievement.title_en || info?.title.en || t('Terjemahan judul belum tersedia.', 'English title not available yet.')
        : achievement.title;

      return {
        imageUrl: achievement.image_url ?? null,
        imageAlt: title,
        badge: t('Prestasi Siswa', 'Student Achievement'),
        title,
        event: lang === 'en'
          ? achievement.description_en
            || [info?.event.en, info?.detail?.en].filter(Boolean).join(' ')
            || t('Terjemahan deskripsi belum tersedia.', 'English description not available yet.')
          : achievement.description,
        participant: info
          ? `${info.name.en}${info.grade ? ` · ${t(`Kelas ${info.grade}`, `Grade ${info.grade}`)}` : ''}`
          : (lang === 'en' ? achievement.date_label_en : achievement.date_label) ?? undefined,
      };
      })
    : staticAchievements;

  const togglePanel = (panel: HomePanelKey) => {
    setOpenPanels((current) => (current.includes(panel) ? current.filter((item) => item !== panel) : [...current, panel]));
  };

  const weeklyTrend = getLastSevenDays(lang).map(({ date, label }) => ({
    date,
    label,
    count: weeklyVisitorStats.daily[date] || 0,
  }));
  const weeklyTotal = weeklyVisitorStats.unique_visitors;
  const maxWeeklyCount = Math.max(...weeklyTrend.map((day) => day.count), 1);

  return (
    <div ref={pageRef} className="relative overflow-x-hidden bg-linear-to-b from-slate-100 via-slate-50 to-sky-100/70 pb-32 dark:from-[#050816] dark:via-[#0a1024] dark:to-[#07101f]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[85vh] h-[2400px]">
        <div className="absolute -left-32 top-10 h-[28rem] w-[28rem] rounded-full bg-sky-300/40 blur-3xl dark:bg-indigo-600/20" />
        <div className="absolute -right-24 top-[40rem] h-[28rem] w-[28rem] rounded-full bg-violet-300/30 blur-3xl dark:bg-cyan-500/15" />
        <div className="absolute -left-24 top-[90rem] h-[28rem] w-[28rem] rounded-full bg-teal-200/40 blur-3xl dark:bg-blue-500/15" />
        <div className="absolute -right-32 top-[140rem] h-[28rem] w-[28rem] rounded-full bg-sky-300/30 blur-3xl dark:bg-indigo-600/15" />
      </div>

      {/* 1. HERO */}
      <section className="relative h-[85vh] min-h-[520px] w-full overflow-hidden bg-slate-950">
        <img src="/img/smpkemuhprofil.jpeg" alt="SMP Muhammadiyah Kembaran" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-slate-950/65 via-slate-950/10 to-transparent" />
        <div className="absolute inset-0 flex items-end justify-center px-4 pb-24 text-center text-white sm:pb-28">
          <div className="rise-in max-w-3xl [text-shadow:0_1px_12px_rgba(0,0,0,0.55)]">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-white">{t('Selamat Datang di Website Resmi','Welcome to the Official Website')}</p>
            <h1 className="mt-3 text-3xl font-black uppercase leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              SMP Muhammadiyah Kembaran
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-white sm:text-base sm:leading-7">
              {t('Mewujudkan generasi peserta didik yang unggul dalam ilmu pengetahuan, teguh dalam akidah Islam, mandiri, dan berakhlakul karimah.','Nurturing students who excel in knowledge, stand firm in Islamic faith, and grow independent with noble character.')}
            </p>
          </div>
        </div>
      </section>

      {/* Fakta singkat */}
      <section className="relative z-10 mx-auto mt-8 max-w-6xl px-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: t('Akreditasi','Accreditation'), val: t('Terakreditasi B','Accredited B') },
            { label: t('Kurikulum','Curriculum'), val: 'Merdeka & Ismuba' },
            { label: t('Ekstrakurikuler','Extracurriculars'), val: `${displayEkskuls.length}+ ${t('Pilihan','Options')}` },
            { label: t('Lokasi','Location'), val: 'Kembaran, Banyumas' },
          ].map((item, index) => (
            <div key={item.label} data-reveal className="profile-card-reveal" style={{ transitionDelay: `${450 + index * 90}ms` }}>
              <div className="h-full border border-white/90 bg-white/90 px-4 py-3 shadow-[0_12px_36px_-26px_rgba(15,23,42,0.45)] backdrop-blur-xl transition-colors duration-300 hover:bg-white dark:border-white/15 dark:bg-slate-950/85 dark:hover:bg-slate-950">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">{item.label}</p>
                <p className="mt-1 text-sm font-black text-slate-950 dark:text-white">{item.val}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. SAMBUTAN */}
      <section id="sambutan" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-16 sm:pt-24">
        <SectionHead label={t('Pesan Pimpinan','Message from the Head')} title={t('Sambutan Kepala Sekolah','Headmaster’s Welcome')} />
        <div className={`home-welcome-card grid w-full overflow-hidden rounded-2xl md:grid-cols-[280px_minmax(0,1fr)] ${glass}`}>
          <div className="home-welcome-card__image relative aspect-[3/4] w-full self-start overflow-hidden bg-slate-100 dark:bg-slate-900 md:aspect-auto md:self-stretch">
            {dbStats.photo_url ? (
              <img src={dbStats.photo_url} alt={dbStats.headmaster_name} className="absolute inset-0 h-full w-full object-contain object-center md:object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-linear-to-br from-sky-200/70 via-white to-violet-200/60 text-7xl font-black text-slate-500 dark:from-slate-800 dark:via-slate-900 dark:to-indigo-950 dark:text-slate-400">{dbStats.headmaster_name.charAt(0)}</div>
            )}
          </div>
          <div aria-busy={!schoolStatsLoaded} className="home-welcome-card__content flex flex-col justify-start p-4 sm:p-6">
            {schoolStatsLoaded ? (
              <p className="whitespace-pre-line text-sm leading-6 text-slate-700 dark:text-slate-300">
                {speechText}
              </p>
            ) : (
              <div role="status" aria-label={t('Memuat sambutan kepala sekolah', 'Loading the headmaster welcome')} className="space-y-4">
                <span className="sr-only">{t('Memuat sambutan kepala sekolah', 'Loading the headmaster welcome')}</span>
                <div aria-hidden="true" className="h-4 w-full rounded-sm bg-slate-300/70 blur-[1px] dark:bg-white/15" />
                <div aria-hidden="true" className="h-4 w-[94%] rounded-sm bg-slate-300/70 blur-[1px] dark:bg-white/15" />
                <div aria-hidden="true" className="h-4 w-[86%] rounded-sm bg-slate-300/70 blur-[1px] dark:bg-white/15" />
                <div aria-hidden="true" className="h-4 w-[72%] rounded-sm bg-slate-300/70 blur-[1px] dark:bg-white/15" />
              </div>
            )}
            <div className="mt-5 border-t border-slate-300/60 pt-4 dark:border-white/10">
              <p className="font-black text-slate-950 dark:text-white">{dbStats.headmaster_name}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('Kepala Sekolah SMP Muhammadiyah Kembaran','Headmaster of SMP Muhammadiyah Kembaran')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. VISI & MISI */}
      <section id="visi-misi" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:pt-32">
        <div className="space-y-5">
          <div data-reveal className="profile-card-reveal" style={{ transitionDelay: '0ms' }}>
            <HomeAccordionPanel id="visi" number="01" title={t('VISI', 'VISION')} open={openPanels.includes('visi')} onToggle={() => togglePanel('visi')}>
              <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{lang === 'en' ? SCHOOL_VISION_CONTEXT_EN : SCHOOL_VISION_CONTEXT}</p>
              <p className="border-l-2 border-slate-400/60 pl-4 text-base font-semibold leading-7 text-slate-950 dark:border-white/30 dark:text-white">
                {t('Visi SMP Muhammadiyah Kembaran:', 'Vision of SMP Muhammadiyah Kembaran:')} {lang === 'en' ? SCHOOL_VISION_EN : SCHOOL_VISION}
              </p>
            </HomeAccordionPanel>
          </div>
          <div data-reveal className="profile-card-reveal" style={{ transitionDelay: '180ms' }}>
            <HomeAccordionPanel id="misi" number="02" title={t('MISI', 'MISSION')} open={openPanels.includes('misi')} onToggle={() => togglePanel('misi')}>
              <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
                {t('Untuk mewujudkan visi tersebut, sekolah menjalankan misi berdasarkan masukan seluruh warga sekolah:', 'To realize this vision, the school carries out its mission based on input from all school members:')}
              </p>
              <ol className="space-y-3">
                {(lang === 'en' ? SCHOOL_MISSIONS_EN : SCHOOL_MISSIONS).map((mission, index) => (
                  <li key={mission} className="flex gap-4 text-sm leading-7 text-slate-600 dark:text-slate-300">
                    <span className="font-mono font-semibold text-slate-400 dark:text-slate-500">{String(index + 1).padStart(2, '0')}</span>
                    <span>{mission}</span>
                  </li>
                ))}
              </ol>
            </HomeAccordionPanel>
          </div>
        </div>
      </section>

      {/* 4. GURU DAN STAF */}
      <section id="guru" data-reveal className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:pt-32">
        <SectionHead label={t('Orang-Orang di Balik Sekolah','The People Behind the School')} title={t('Guru dan Staf','Teachers & Staff')} desc={t('Kenali pendidik yang mendampingi perjalanan belajar siswa.','Meet the educators who guide our students’ learning journey.')} />
        <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {displayTeachers.slice(0, 5).map((teacher, index) => (
            <Link href="/guru" key={teacher.id || teacher.name || index} className={`group relative w-48 shrink-0 snap-start overflow-hidden sm:w-56 ${glass} ${glassHover}`}>
              <div className="relative aspect-[4/5] overflow-hidden bg-slate-200 dark:bg-slate-900">
                {teacher.photo_url ? <img src={teacher.photo_url} alt={`${t('Foto','Photo of')} ${teacher.name}`} className="h-full w-full object-cover object-top" /> : <div className="flex h-full items-center justify-center bg-linear-to-br from-sky-200/70 via-white to-violet-200/60 text-6xl font-black text-slate-500 dark:from-slate-800 dark:via-slate-900 dark:to-indigo-950 dark:text-slate-400">{teacher.name.charAt(0)}</div>}
                <div className="absolute inset-x-0 bottom-0 bg-white/85 p-3 text-slate-950 backdrop-blur-md dark:bg-slate-950/85 dark:text-white">
                  <h3 className="text-sm font-black leading-tight">{teacher.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-white/80">{lang === 'en' ? translateTeacherRole(teacher.role) : teacher.role}</p>
                </div>
              </div>
            </Link>
          ))}
          <HomeSeeMoreCard
            href="/guru"
            label={t('Lihat Selengkapnya', 'See More')}
            className="w-48 shrink-0 sm:w-56"
          />
        </div>
      </section>

      {/* 5. SARANA & PRASARANA */}
      <section id="sarana" data-reveal className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:pt-32">
        <SectionHead label={t('Fasilitas Sekolah','School Facilities')} title={t('Sarana & Prasarana','Facilities')} desc={t('Ruang belajar dan sarana penunjang kegiatan siswa.','Learning spaces and facilities that support student activities.')} />
        <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {displayFacilities.slice(0, 5).map((facility, idx) => {
            const defaultFacility = findDefaultFacilityTranslation(facility.name);
            const name = lang === 'en' ? facility.name_en || defaultFacility?.name_en || t('Sarana sekolah', 'School facility') : facility.name;
            const description = lang === 'en' ? facility.description_en || defaultFacility?.description_en || t('Terjemahan deskripsi belum tersedia.', 'English description not available yet.') : facility.description;

            return (
            <div key={idx} className={`group min-w-72 snap-start overflow-hidden sm:min-w-80 ${glass} ${glassHover}`}>
              <div className="h-48 w-full overflow-hidden bg-slate-200 dark:bg-slate-900">
                <img src={facility.image_url || 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=600&auto=format&fit=crop&q=80'} alt={name} className="h-full w-full object-cover" />
              </div>
              <div className="p-5">
                <h3 className="text-sm font-black text-slate-950 dark:text-white">{name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
              </div>
            </div>
            );
          })}
          <HomeSeeMoreCard
            href="/profil/sarana-prasarana"
            label={t('Lihat Selengkapnya', 'See More')}
            className="min-w-72 sm:min-w-80"
          />
        </div>
      </section>

      {/* 6. EKSTRAKURIKULER */}
      <section id="ekskul" data-reveal className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:pt-32">
        <SectionHead label={t('Pengembangan Bakat','Talent Development')} title={t('Ekstrakurikuler','Extracurriculars')} desc={t('Ruang pembinaan minat, kreativitas, dan kepemimpinan siswa.','A space to nurture students’ interests, creativity, and leadership.')} />
        <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {displayEkskuls.slice(0, 5).map((ekskul) => {
            const name = lang === 'en' ? ekskul.name_en || t('Kegiatan siswa', 'Student activity') : ekskul.name;
            const tag = lang === 'en' ? ekskul.tag_en || 'ACTIVITY' : ekskul.tag;
            const description = lang === 'en' ? ekskul.description_en || t('Terjemahan deskripsi belum tersedia.', 'English description not available yet.') : ekskul.description;

            return (
            <div key={ekskul.id || ekskul.name} className={`group flex min-w-72 snap-start flex-col overflow-hidden sm:min-w-80 ${glass} ${glassHover}`}>
              <div className="relative h-44 w-full overflow-hidden bg-slate-200 dark:bg-slate-900">
                {ekskul.image_url ? (
                  <img src={ekskul.image_url} alt={name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center bg-linear-to-br from-sky-100 via-white to-violet-100 text-sky-700 dark:from-slate-800 dark:via-slate-900 dark:to-indigo-950 dark:text-sky-300">
                    <span className="flex h-20 w-20 items-center justify-center border border-current/20 text-2xl font-black">{ekskul.badge || '☆'}</span>
                  </div>
                )}
                <span className="absolute left-3 top-3 border border-white/70 bg-white/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-800 backdrop-blur-md dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-200">
                  {tag || ekskul.badge || 'ACTIVITY'}
                </span>
              </div>
              <div className="p-5">
                <h3 className="text-sm font-black text-slate-950 dark:text-white">{name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
              </div>
            </div>
            );
          })}
          <HomeSeeMoreCard
            href="/akademik/ekstrakurikuler"
            label={t('Lihat Selengkapnya', 'See More')}
            className="min-w-72 sm:min-w-80"
          />
        </div>
      </section>

      {/* 7. PRESTASI */}
      <section id="prestasi" data-reveal className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:pt-32">
        <SectionHead label={t('Capaian Siswa','Student Success')} title={t('Prestasi','Achievements')} desc={t('Dokumentasi kejuaraan dan pencapaian siswa-siswi kami.','Documentation of our students’ championships and accomplishments.')} />
        <div
          role="region"
          aria-label={t('Daftar prestasi, geser untuk melihat lainnya', 'Achievements, scroll to see more')}
          tabIndex={0}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-4 pt-2 [scrollbar-width:thin]"
        >
          {displayAchievements.slice(0, 5).map((achievement, index) => (
            <Link
              href="/prestasi"
              key={`${achievement.title}-${index}`}
              className="w-[78%] shrink-0 snap-start sm:w-[48%] lg:w-[23%]"
            >
              <AchievementCard {...achievement} />
            </Link>
          ))}
          <HomeSeeMoreCard
            href="/prestasi"
            label={t('Lihat Selengkapnya', 'See More')}
            className="w-[78%] shrink-0 sm:w-[48%] lg:w-[23%]"
          />
        </div>
      </section>

      {/* 8. STATISTIK */}
      <section id="statistik" data-reveal className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:pt-32">
        <SectionHead label={t('Lalu Lintas Informasi','Information Traffic')} title={t('Statistik Pengunjung','Visitor Statistics')} desc={t('Ringkasan kunjungan pada halaman publik sekolah.','Summary of visits to the school’s public pages.')}>
          <span className="inline-flex w-fit items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className={`h-2 w-2 rounded-full ${hasVisitorData ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {hasVisitorData ? 'Realtime' : t('Belum tersedia','Not available')}
          </span>
        </SectionHead>

        {hasVisitorData ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                { icon: Users, label: t('Total pengunjung', 'Total visitors'), value: visitorStats.total, note: t('Sejak website aktif', 'Since the website went live') },
                { icon: CalendarDays, label: t('7 hari terakhir', 'Last 7 days'), value: weeklyTotal, note: t('Pengunjung unik minggu ini', 'Unique visitors this week') },
                { icon: Eye, label: t('Hari ini', 'Today'), value: visitorStats.today, note: t('Pengunjung unik hari ini', 'Unique visitors today') },
              ].map((stat) => (
                <div key={stat.label} className={statCard}>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-sky-400/10 dark:text-sky-300">
                    <stat.icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{stat.label}</p>
                    <p className="mt-0.5 text-3xl font-black text-blue-950 dark:text-white">{stat.value.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{stat.note}</p>
                  </div>
                </div>
              ))}
            </div>

            {hasWeeklyVisitorData ? (
              <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-7">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-black text-blue-950 dark:text-white">{t('Pengunjung 7 Hari Terakhir', 'Visitors in the Last 7 Days')}</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('Jumlah pengunjung unik website per hari.', 'Unique website visitors per day.')}</p>
                  </div>
                </div>
                <div className="mt-6 grid h-48 grid-cols-7 items-end gap-2 sm:gap-4" role="img" aria-label={t('Grafik pengunjung 7 hari terakhir', 'Visitor chart for the last 7 days')}>
                  {weeklyTrend.map((item, index) => {
                    const isToday = index === weeklyTrend.length - 1;
                    const heightPercent = Math.max(4, (item.count / maxWeeklyCount) * 100);
                    return (
                      <div key={item.date} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5" title={`${item.label}: ${item.count}`}>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.count.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}</span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            className={`w-full rounded-t-md transition-[height] duration-700 ${isToday ? 'bg-blue-600 dark:bg-sky-400' : 'bg-blue-200 dark:bg-sky-400/35'}`}
                            style={{ height: `${heightPercent}%` }}
                          />
                        </div>
                        <span className={`text-[11px] ${isToday ? 'font-bold text-blue-700 dark:text-sky-300' : 'text-slate-500 dark:text-slate-400'}`}>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{t('Satu browser/perangkat dihitung maksimal sekali per hari.', 'Each browser/device counts at most once per day.')}</p>
              </div>
            ) : (
              <p role="status" className="rounded-2xl border border-slate-200/80 bg-white/80 p-6 text-sm text-slate-500 shadow-sm dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                {t('Tren pengunjung mingguan belum tersedia saat ini.', 'The weekly visitor trend is temporarily unavailable.')}
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-2xl border border-slate-200/80 bg-white/80 p-8 text-sm leading-6 text-slate-500 shadow-sm dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
            {t('Data kunjungan belum tersedia. Statistik akan muncul setelah pencatatan Supabase diaktifkan.', 'Visit data is not available yet. Statistics will appear once Supabase tracking is enabled.')}
          </p>
        )}
      </section>

      <section id="layanan-publik" data-reveal className="relative z-10 mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
        <SectionHead
          label={t('Informasi dan Administrasi', 'Information & Administration')}
          title={t('Layanan Publik', 'Public Services')}
          desc={t(
            'Akses pendaftaran online dan layanan pengiriman surat untuk SMP Muhammadiyah Kembaran.',
            'Access online admissions and letter submission services for SMP Muhammadiyah Kembaran.',
          )}
        />
        <div className="grid gap-5 md:grid-cols-2">
          <article className="min-w-0 border border-white/70 bg-linear-to-br from-sky-200/60 via-white/55 to-cyan-100/50 p-6 shadow-[0_20px_60px_-40px_rgba(56,189,248,0.55)] backdrop-blur-2xl dark:border-white/10 dark:from-sky-500/15 dark:via-white/[0.04] dark:to-cyan-500/10 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center border border-sky-700/20 bg-white/60 text-sky-800 dark:border-white/10 dark:bg-white/[0.08] dark:text-sky-300">
              <UserRoundPlus aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-5 text-2xl font-black text-slate-950 dark:text-white">
              {t('Pendaftaran Online', 'Online Admission')}
            </h3>
            <p className="mt-3 min-h-14 text-sm leading-6 text-slate-700 dark:text-slate-300">
              {t(
                'Daftarkan calon murid baru melalui formulir pendaftaran online.',
                'Register a new student using the online admission form.',
              )}
            </p>
            <Link
              href="/layanan-publik/spmb-online"
              className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-slate-950 px-5 py-3 text-xs font-bold uppercase tracking-[0.15em] text-white transition-colors hover:bg-sky-700 dark:bg-white dark:text-slate-950 dark:hover:bg-sky-200"
            >
              {t('Lihat SPMB Online', 'View Online Admission')}
            </Link>
          </article>

          <article className="min-w-0 border border-white/70 bg-linear-to-br from-violet-200/55 via-white/55 to-indigo-100/50 p-6 shadow-[0_20px_60px_-40px_rgba(139,92,246,0.45)] backdrop-blur-2xl dark:border-white/10 dark:from-violet-500/15 dark:via-white/[0.04] dark:to-indigo-500/10 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center border border-violet-700/20 bg-white/60 text-violet-800 dark:border-white/10 dark:bg-white/[0.08] dark:text-violet-300">
              <FileText aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="mt-5 text-2xl font-black text-slate-950 dark:text-white">
              {t('Surat Masuk', 'Incoming Mail')}
            </h3>
            <p className="mt-3 min-h-14 text-sm leading-6 text-slate-700 dark:text-slate-300">
              {t(
                'Kirim surat atau dokumen kepada pihak SMP Muhammadiyah Kembaran melalui formulir surat masuk.',
                'Send a letter or document to SMP Muhammadiyah Kembaran using the incoming mail form.',
              )}
            </p>
            <Link
              href="/layanan-publik/surat-masuk"
              className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-slate-950 px-5 py-3 text-xs font-bold uppercase tracking-[0.15em] text-white transition-colors hover:bg-violet-700 dark:bg-white dark:text-slate-950 dark:hover:bg-violet-200"
            >
              {t('Kirim Surat Masuk', 'Submit Incoming Mail')}
            </Link>
          </article>
        </div>
      </section>

    </div>
  );
}

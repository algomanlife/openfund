import { Link } from 'react-router-dom'
import InformationShell, { Hero, useInformationLocale } from '../information/InformationShell'
import { labels, number, text } from '../information/content'
import { useSiteLibrary } from '../../cms/siteContent'
import type { LearningPathContent } from '../../cms/contentTypes'
import './learn.css'
import DirArrow from '../../ui/DirArrow'

type Locale = import('../../i18n/locales').AppLocale

const LEVEL_LABELS: Record<LearningPathContent['level'], ReturnType<typeof text>> = {
  foundation: text('Foundation', 'پایه'),
  practitioner: text('Practitioner', 'کاربردی'),
  advanced: text('Advanced', 'پیشرفته'),
}

/* one quiet animated mark per path (owner request 2026-12-11): the motion
   says what the path is about; it stops for reduced motion */
const PATH_ART: Record<string, string> = {
  'perpetual-futures-mechanics': 'perp',
  'leverage-and-risk': 'lever',
  'prop-trading-explained': 'prop',
  'trading-process-and-psychology': 'mind',
  'on-chain-transparency': 'chain',
}
function PathArt({ kind }: { kind: string }) {
  return <span className="learn-path-art" data-art={kind} aria-hidden="true">
    <svg viewBox="0 0 64 64">
      {kind === 'perp' && <>
        <path className="la-soft" d="M6 32h52" />
        <path className="la-line" d="M6 32c6-14 12-14 18 0s12 14 18 0 12-14 16-6" />
        <circle className="la-dot la-run" r="3" ><animateMotion dur="4s" repeatCount="indefinite" path="M6 32c6-14 12-14 18 0s12 14 18 0 12-14 16-6" /></circle>
      </>}
      {kind === 'lever' && <>
        <path className="la-fill la-dim" d="M32 38l-9 16h18z" />
        <path className="la-soft" d="M8 56h48" />
        <g className="la-tilt"><path className="la-line" d="M6 36h52" /><rect className="la-fill" x="8" y="22" width="14" height="14" rx="3" /><circle className="la-fill la-dim" cx="51" cy="31" r="5" /></g>
      </>}
      {kind === 'prop' && <>
        <path className="la-soft" d="M8 54h48" />
        <rect className="la-bar" x="12" y="40" width="9" height="14" rx="2" />
        <rect className="la-bar" x="27" y="30" width="9" height="24" rx="2" style={{ animationDelay: '.3s' }} />
        <rect className="la-bar" x="42" y="18" width="9" height="36" rx="2" style={{ animationDelay: '.6s' }} />
        <path className="la-line la-flag" d="M46.5 18V7l8 3.5-8 3.5" />
      </>}
      {kind === 'mind' && <>
        <circle className="la-soft" cx="32" cy="32" r="22" />
        <circle className="la-ring" cx="32" cy="32" r="14" />
        <circle className="la-ring" cx="32" cy="32" r="14" style={{ animationDelay: '1.2s' }} />
        <circle className="la-dot" cx="32" cy="32" r="4" />
        <path className="la-line" d="M32 6v8M32 50v8M6 32h8M50 32h8" />
      </>}
      {kind === 'chain' && <>
        {[0, 1, 2].map(i => <rect key={i} className="la-block" x={6 + i * 20} y="24" width="14" height="16" rx="3" style={{ animationDelay: `${i * .45}s` }} />)}
        <path className="la-line" d="M20 32h6M40 32h6" />
      </>}
    </svg>
  </span>
}

function PathCard({ path, locale, index }: { path: LearningPathContent; locale: Locale; index: number }) {
  const minutes = path.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)
  return <Link to={`/${locale}/learn/paths/${path.slug}`} className="uk-card uk-card-default uk-card-hover uk-card-body learn-path-card">
    <div className="learn-path-top">
      <PathArt kind={PATH_ART[path.slug] || ['perp', 'lever', 'prop', 'mind', 'chain'][index % 5]} />
      <span className="learn-path-eyebrow">{path.eyebrow[locale]}</span>
    </div>
    <h2>{path.title[locale]}</h2>
    <p>{path.summary[locale]}</p>
    <div className="learn-path-meta">
      <span className="pill">{LEVEL_LABELS[path.level][locale]}</span>
      <span>{number(path.lessons.length, locale)} {text('lessons', 'درس')[locale]}</span>
      <span dir="auto">{number(minutes, locale)} {text('min', 'دقیقه')[locale]}</span>
    </div>
  </Link>
}

export default function Learn() {
  const locale = useInformationLocale()
  const { library } = useSiteLibrary()
  const totalLessons = library.paths.reduce((sum, path) => sum + path.lessons.length, 0)
  const totalMinutes = library.paths.reduce((sum, path) => sum + path.lessons.reduce((s, l) => s + l.minutes, 0), 0)

  return <InformationShell page="learn" description={text(
    'The Openfund Learning Center: five learning paths from perpetual futures mechanics to on-chain transparency, a 40-term glossary and lessons that link to the calculators.',
    'مرکز آموزش اوپن‌فاند: پنج مسیر یادگیری از مکانیک معاملات آنی تا شفافیت درون‌زنجیره‌ای، واژه‌نامهٔ ۴۰ اصطلاح و درس‌هایی که به محاسبه‌گرها وصل می‌شوند.')[locale]}>
    <Hero locale={locale} page="learn"
      title={text('Understand the market,', 'بازار را بفهم،')[locale]}
      accent={text('then trade it', 'بعد معامله کن')[locale]}
      intro={text(
        'Five short paths that take you from how a perpetual contract works to managing risk, passing a prop challenge and checking every trade on-chain. Each lesson is plain, shows its formulas and ends with a tool to try it yourself.',
        'پنج مسیر کوتاه که از سازوکار قرارداد آنی شروع می‌شود و تا مدیریت ریسک، قبولی در چلنج پراپ و بررسی درون‌زنجیره‌ای هر معامله پیش می‌رود. هر درس ساده است، فرمول‌هایش را نشان می‌دهد و با ابزاری تمام می‌شود که خودت امتحانش کنی.')[locale]}>
      <div className="info-hero-meta">
        <span className="pill">{text('Educational, not advice', 'آموزشی، نه توصیه')[locale]}</span>
        <span>{number(library.paths.length, locale)} {text('paths', 'مسیر')[locale]}</span>
        <span>{number(totalLessons, locale)} {text('lessons', 'درس')[locale]}</span>
        <span dir="auto">{number(totalMinutes, locale)} {text('min', 'دقیقه')[locale]}</span>
      </div>
    </Hero>

    <div className="container learn-index">
      <aside className="uk-alert uk-alert-primary info-notice">
        <span className="tiny-mark" aria-hidden="true">◇</span>
        <p>{text(
          'The material explains how markets and instruments work in general, and which parts of Openfund are live today. It is not a promise of profit, and it does not claim features that are not enabled in this release.',
          'این مطالب توضیح می‌دهند بازارها و ابزارها به‌طور کلی چگونه کار می‌کنند و کدام بخش‌های اوپن‌فاند امروز فعال است. نه وعدهٔ سود است و نه ادعای قابلیتی که در این نسخه فعال نیست.')[locale]}</p>
      </aside>

      <div className="learn-path-grid">
        {library.paths.map((path, i) => <PathCard key={path.slug} path={path} locale={locale} index={i} />)}
      </div>

      <section className="learn-glossary-teaser">
        <h2>{text('The glossary', 'واژه‌نامه')[locale]}</h2>
        <p>{text(
          'Forty terms traders actually meet — funding, mark price, maintenance margin, drawdown, expectancy — defined in one line and in depth.',
          'چهل اصطلاحی که معامله‌گر واقعاً با آن‌ها روبه‌رو می‌شود — فاندینگ، مارک پرایس، مارجین نگهداری، دراودان، امید ریاضی — با یک خط تعریف و با توضیح کامل.')[locale]}</p>
        <div className="hero-actions">
          <Link className="uk-button uk-button-primary button" to={`/${locale}/learn/glossary`}>{text('Open the glossary', 'واژه‌نامه را باز کن')[locale]} <DirArrow kind="forward-down" /></Link>
          <Link className="text-link" to={`/${locale}/tools`}>{labels.tools[locale]} <DirArrow kind="external" /></Link>
        </div>
      </section>

      <div className="info-end">
        <p>{text('Pick a path and read the first lesson — it takes about ten minutes.', 'یک مسیر را انتخاب کن و درس اولش را بخوان — حدود ده دقیقه وقت می‌برد.')[locale]}</p>
        <div className="hero-actions">
          {library.paths[0] && <Link className="uk-button uk-button-primary button" to={`/${locale}/learn/paths/${library.paths[0].slug}`}>{text('Start with', 'شروع کن با')[locale]} {library.paths[0].title[locale]} <DirArrow kind="forward-down" /></Link>}
          <Link className="text-link" to={`/${locale}/faq`}>{labels.faq[locale]} <DirArrow kind="external" /></Link>
        </div>
      </div>
    </div>
  </InformationShell>
}

/* Council NFT copy and facts (owner decision 2026-12-29, ADR 0092).
   Price, artwork, network, marketplace, sale date and the number of observer
   passes are not decided: the page says "To be announced" and never guesses. */
import { text, type Localized } from '../information/content'
import { COUNCIL_SEATS } from './CouncilChamber'

/** one council pass per council seat */
export const COUNCIL_PASSES = COUNCIL_SEATS

export const nftCopy = {
  title: text('Openfund Council NFT', 'NFT شورای اوپن‌فاند'),
  accent: text('Your pass to the council', 'مجوز حضور تو در شورا'),
  intro: text('Only Council NFT holders can enter the Openfund council. There is one council pass for each of the ten seats, and a limited number of passes for observers.',
    'فقط دارندگان NFT شورا می‌توانند وارد شورای اوپن‌فاند شوند. برای هر یک از ده کرسی یک مجوز شورا وجود دارد و تعداد محدودی مجوز هم برای ناظران است.'),
  scene: text('Illustration: council passes leave a floating card one by one and light up ten council seats, then the observer gallery behind them.',
    'تصویر نمونه: مجوزهای شورا یکی‌یکی از یک کارت شناور جدا می‌شوند و ده کرسی شورا و سپس جایگاه ناظران پشت آن‌ها را روشن می‌کنند.'),
  saleSoon: text('Sale not open yet', 'فروش هنوز باز نشده'),
  seeCouncil: text('See the council', 'دیدن شورا'),
  tba: text('To be announced', 'به‌زودی اعلام می‌شود'),
  councilPass: text('Council pass', 'مجوز شورا'),
  observerPass: text('Observer pass', 'مجوز ناظر'),
  holderOnly: text('Holders only', 'ویژهٔ دارندگان'),
  passesTitle: text('Two passes, two roles', 'دو مجوز، دو نقش'),
  wallTitle: text('Ten seats, ten passes', 'ده کرسی، ده مجوز'),
  wallIntro: text('The number of council passes equals the number of council seats. The artwork stays sealed until it is announced.',
    'تعداد مجوزهای شورا با تعداد کرسی‌های شورا برابر است. طرح‌ها تا زمان معرفی پنهان می‌مانند.'),
  stepsTitle: text('From wallet to vote', 'از کیف پول تا رأی'),
  factsTitle: text('What is still to come', 'چه چیزهایی بعداً معرفی می‌شود'),
  rulesTitle: text('Council NFT rules', 'قوانین NFT شورا'),
  fullRules: text('Governance and council', 'حاکمیت و شورا'),
  whitepaper: text('Read it in the whitepaper', 'مطالعه در وایت‌پیپر'),
}

export const PASSES: { id: 'council' | 'observer'; name: Localized; count: Localized; points: Localized[] }[] = [
  { id: 'council', name: nftCopy.councilPass, count: text('10 passes, one per seat', '۱۰ مجوز، برای هر کرسی یکی'), points: [
    text('Required to enter the council and take a seat', 'شرط ورود به شورا و گرفتن کرسی'),
    text('One vote on every council proposal', 'یک رأی در هر پیشنهاد شورا'),
    text('The vote counts only while the pass is in your wallet', 'رأی فقط تا وقتی معتبر است که مجوز در کیف پولت باشد'),
  ] },
  { id: 'observer', name: nftCopy.observerPass, count: text('Limited number, to be announced', 'تعداد محدود، به‌زودی اعلام می‌شود'), points: [
    text('Entry to the council as an observer', 'حضور در شورا به‌عنوان ناظر'),
    text('Follow proposals and discussions from the inside', 'دنبال کردن پیشنهادها و گفت‌وگوها از نزدیک'),
    text('Observers do not vote', 'ناظران حق رأی ندارند'),
  ] },
]

export const STEPS: [Localized, Localized][] = [
  [text('Get a pass', 'مجوز بگیر'), text('Buy an official Council NFT when the sale opens.', 'وقتی فروش باز شد، NFT رسمی شورا را بخر.')],
  [text('Connect your wallet', 'کیف پولت را وصل کن'), text('The pass must be in the wallet you sign in with.', 'مجوز باید در همان کیف پولی باشد که با آن وارد می‌شوی.')],
  [text('Take your place', 'در جایگاهت بنشین'), text('After the eligibility check you join as a member or an observer.', 'پس از بررسی شرایط، به‌عنوان عضو یا ناظر وارد می‌شوی.')],
  [text('Vote', 'رأی بده'), text('Council members vote with the wallet that holds the pass.', 'اعضای شورا با کیف پولی رأی می‌دهند که مجوز در آن است.')],
]

export const FACTS: Localized[] = [
  text('Price', 'قیمت'), text('Artwork', 'طرح‌ها'), text('Network and marketplace', 'شبکه و بستر انتشار'),
  text('Sale date', 'زمان فروش'), text('Number of observer passes', 'تعداد مجوزهای ناظر'),
]

export const RULES: Localized[] = [
  text('Only a wallet that holds an officially announced Council NFT can enter the council. Only council pass holders can vote.',
    'فقط کیف پولی که NFT اعلام‌شدهٔ شورا را دارد می‌تواند وارد شورا شود. فقط دارندگان مجوز شورا می‌توانند رأی بدهند.'),
  text('One person holds one seat and one vote. Owning more passes does not add votes.', 'هر فرد یک کرسی و یک رأی دارد. داشتن مجوز بیشتر، رأی بیشتری نمی‌دهد.'),
  text('The pass is required but does not replace the eligibility rules of each council seat. Check them before you buy.', 'داشتن مجوز لازم است، اما جای شرایط هر کرسی شورا را نمی‌گیرد. پیش از خرید آن‌ها را بررسی کن.'),
  text('If the pass leaves your wallet, the right to vote leaves with it.', 'اگر مجوز از کیف پولت خارج شود، حق رأی هم از بین می‌رود.'),
  text('The pass gives no profit share, no claim on the treasury and no control over financial decisions.', 'این مجوز سهم سود، حقی بر خزانه یا کنترلی بر تصمیم‌های مالی نمی‌دهد.'),
  text('Until Openfund announces the official collection here, any NFT sold under this name is not ours.', 'تا وقتی اوپن‌فاند مجموعهٔ رسمی را در همین صفحه معرفی نکرده، هر NFT که با این نام فروخته شود متعلق به ما نیست.'),
]

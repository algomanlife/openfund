import { apiErrorText } from '../features/terminal/model'

type T = (fa: string, en: string) => string

/** What the trader reads when the server refuses an order, a preview, a close,
 *  a cancel or an SL/TP change. One list for all five; an unknown code gets the
 *  general sentence of apiErrorText, which names the code for support. */
export function orderErrorText(code: string | null | undefined, L: T, status = 0): string {
  switch (code) {
    case 'insufficient_margin': return L('مارجین کافی نیست.', 'Insufficient margin.')
    case 'leverage_exceeded': return L('اهرم بیشتر از سقف بازار است.', 'Leverage exceeds the market limit.')
    case 'market_closed': return L('این بازار بسته است.', 'This market is closed.')
    case 'stale_price': return L('قیمت به‌روز نیست — دوباره تلاش کن.', 'Stale price — try again.')
    case 'unknown_market': return L('بازار نامعتبر است.', 'Unknown market.')
    case 'sl_above_mark': return L('استاپ‌لاس باید زیر قیمت مارک باشد.', 'Stop loss must be below the mark price.')
    case 'sl_below_mark': return L('استاپ‌لاس باید بالای قیمت مارک باشد.', 'Stop loss must be above the mark price.')
    case 'tp_below_mark': return L('تیک‌پرافیت باید بالای قیمت مارک باشد.', 'Take profit must be above the mark price.')
    case 'tp_above_mark': return L('تیک‌پرافیت باید زیر قیمت مارک باشد.', 'Take profit must be below the mark price.')
    case 'invalid_sl': return L('قیمت حد ضرر معتبر نیست.', 'Enter a valid Stop Loss price.')
    case 'invalid_tp': return L('قیمت حد سود معتبر نیست.', 'Enter a valid Take Profit price.')
    case 'margin_too_small': return L('کولترال کمتر از حداقل است.', 'Collateral below the minimum.')
    case 'margin_too_large': return L('کولترال بیشتر از حداکثر است.', 'Collateral above the maximum.')
    case 'position_size_out_of_range': return L('اندازهٔ پوزیشن بیرون از بازهٔ مجاز است.', 'The position size is outside the allowed range.')
    case 'target_above_mark': return L('قیمت تریگر این سفارش باید برابر یا کمتر از قیمت مارک باشد.', 'The trigger price of this order must be at or below the mark price.')
    case 'target_below_mark': return L('قیمت تریگر این سفارش باید برابر یا بیشتر از قیمت مارک باشد.', 'The trigger price of this order must be at or above the mark price.')
    case 'target_price_required': return L('قیمت تریگر لازم است.', 'Trigger price required.')
    case 'lots_unavailable': return L('برای این بازار لاتیج تعریف نشده است.', 'No lot is defined for this market.')
    case 'below_lot_min': return L('لاتیج کمتر از حداقل است.', 'Lotage below the minimum.')
    case 'off_lot_step': return L('لاتیج باید مضربی از گام لات باشد.', 'Lotage must be a multiple of the lot step.')
    case 'invalid_lots': return L('لاتیج نامعتبر است.', 'Enter a valid lotage.')
    case 'quantity_precision': return L('اندازهٔ نماد بیش از دقت مجاز رقم اعشار دارد.', 'The quantity has more decimals than this market allows.')
    case 'invalid_order_size': return L('اندازهٔ سفارش نامعتبر است.', 'Invalid order size.')
    case 'instrument_minimum_size': return L('اندازهٔ سفارش کمتر از حداقل این بازار است.', 'The order is below this market\'s minimum size.')
    case 'invalid_numeric_input': case 'invalid_fraction': return L('یک عدد معتبر وارد کن.', 'Enter a valid number.')
    case 'partial_close_too_small': return L('این بخش برای بستن جداگانه خیلی کوچک است؛ بخش بزرگ‌تری را ببند.', 'This part is too small to close on its own. Close a larger part.')
    case 'position_not_open': case 'not_found': return L('این پوزیشن دیگر باز نیست.', 'This position is no longer open.')
    case 'order_not_pending': return L('این سفارش دیگر در انتظار نیست.', 'This order is no longer pending.')
    case 'challenge_not_active': case 'challenge_not_started': return L('این چالش فعال نیست و سفارشی نمی‌پذیرد.', 'This challenge does not accept orders.')
    case 'trial_permanently_disabled': return L('این حساب برای همیشه غیرفعال شده است.', 'This Free Trial is permanently disabled.')
    case 'settlement_unavailable': return L('الان در دسترس نیست. کمی بعد دوباره تلاش کن.', 'Unavailable right now. Try again in a moment.')
    case 'rate_limited': return L('درخواست‌ها زیاد است. یک دقیقه صبر کن و دوباره تلاش کن.', 'Too many requests. Wait a minute and try again.')
    case 'funded_agreement_required': return L('پیش از اولین معامله در حساب فاندشده، توافق‌نامهٔ معامله‌گر فاندشده را از پنل حساب کاربری با کیف پولت امضا کن.', 'Before the first trade on a funded account, sign the funded-trader agreement with your wallet in your account panel.')
  }
  if (!code || status >= 500) return L('الان در دسترس نیست. کمی بعد دوباره تلاش کن.', 'Unavailable right now. Try again in a moment.')
  return apiErrorText(code, L)
}

/** The server did not judge the order: asking again later can succeed. */
export const isTemporary = (code: string | null | undefined, status: number) =>
  status === 0 || status === 429 || status >= 500 || code === 'stale_price' || code === 'rate_limited'

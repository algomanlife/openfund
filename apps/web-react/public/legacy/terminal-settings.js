/* ============================================================
   OPENFUND TERMINAL — settings panel
   A gear button at the end of the market bar opens one dialog with a
   searchable section list (Display · Trading · Alerts). Every control
   drives an existing terminal behaviour; nothing here trades, signs or
   moves funds.

   Storage: a signed-in wallet's settings are saved through the chart
   workspace sync (legacy/chart-workspace.js, scope doc:terminal-settings)
   and follow the wallet; a guest keeps them in this browser.

   Theme: Light and Dark are the site-wide theme, owned by the React shell
   (the terminal asks it through postMessage 'openfund-set-theme'); Black,
   Retrowave, Terminal and Color vision deficiency are dark palettes applied
   here as html[data-palette]. Language changes ask the shell to open the
   same page in the chosen locale ('openfund-set-locale').

   This classic script runs after legacy/terminal.js and reaches it only
   through window.__ofTerminalBridge (display state and renderers).
   ============================================================ */
(function () {
  'use strict';
  const B = window.__ofTerminalBridge;
  if (!B) return;
  const { S, board, I18N, t, toast, setTheme, setLang, chartThemeName, renderFavStrip, paintFavPrices, tradingPrefs, setTradingPrefs } = B;
  const doc = document;
  const $id = id => doc.getElementById(id);

  /* ---------------- strings (all terminal locales) ---------------- */
  const STR = {
    en: {
      'cfg.title': 'Settings', 'cfg.open': 'Terminal settings', 'cfg.search': 'Search settings', 'cfg.none': 'No matching settings', 'cfg.close': 'Close',
      'cfg.g.display': 'Display', 'cfg.g.trading': 'Trading', 'cfg.g.alerts': 'Alerts',
      'cfg.s.appearance': 'Appearance', 'cfg.s.layout': 'Layout', 'cfg.s.chart': 'Chart', 'cfg.s.fav': 'Favorites Bar',
      'cfg.s.trade': 'Trade Panel', 'cfg.s.book': 'Order Book & Trades', 'cfg.s.notif': 'Notifications', 'cfg.s.sounds': 'Sounds',
      'cfg.theme': 'Theme', 'cfg.th.light': 'Light', 'cfg.th.dark': 'Dark', 'cfg.th.black': 'Black', 'cfg.th.retro': 'Retrowave', 'cfg.th.terminal': 'Terminal', 'cfg.th.cvd': 'Color vision deficiency',
      'cfg.language': 'Language',
      'cfg.lay.side': 'Trade panel position', 'cfg.lay.left': 'Left', 'cfg.lay.right': 'Right',
      'cfg.lay.reset': 'Reset layout', 'cfg.lay.resetHint': 'Restore the default trading page panels', 'cfg.reset': 'Reset',
      'cfg.ch.quick': 'Chart quick trade', 'cfg.ch.quickHint': 'A bar on the chart to open a market long or short through the same pipeline as the order panel',
      'cfg.ch.markers': 'Buy/Sell markers', 'cfg.ch.markersHint': 'Your executions drawn on the chart',
      'cfg.ch.info': 'Position information', 'cfg.ch.infoHint': 'Entry, PnL and protection labels of your positions',
      'cfg.fav.show': 'Show favorites bar', 'cfg.fav.icon': 'Show icon', 'cfg.fav.name': 'Show name', 'cfg.fav.price': 'Show price', 'cfg.fav.change': 'Show 24h change', 'cfg.fav.hideClosed': 'Hide closed markets',
      'cfg.tr.confirm': 'Show trade confirmation', 'cfg.tr.confirmHint': 'Review every order before it is sent',
      'cfg.bk.show': 'Show order book & trades panel', 'cfg.bk.compact': 'Compact', 'cfg.bk.flash': 'Row price flash',
      'cfg.nt.position': 'Notification position', 'cfg.nt.tl': 'Top left', 'cfg.nt.tr': 'Top right', 'cfg.nt.bl': 'Bottom left', 'cfg.nt.br': 'Bottom right',
      'cfg.sd.on': 'Trade sounds', 'cfg.sd.onHint': 'Play a sound when your orders execute or fail', 'cfg.sd.volume': 'Volume',
      'cfg.sd.open': 'Position opened', 'cfg.sd.openHint': 'An order opened a position', 'cfg.sd.order': 'Order placed', 'cfg.sd.orderHint': 'A limit or stop order was accepted',
      'cfg.sd.fail': 'Order failed', 'cfg.sd.failHint': 'An order or action was rejected', 'cfg.sd.play': 'Play',
      'cfg.snd.chime': 'Chime', 'cfg.snd.pop': 'Pop', 'cfg.snd.coin': 'Coin', 'cfg.snd.fall': 'Fall', 'cfg.snd.alarm': 'Alarm', 'cfg.snd.buzz': 'Buzz',
    },
    fa: {
      'cfg.title': 'تنظیمات', 'cfg.open': 'تنظیمات ترمینال', 'cfg.search': 'جستجوی تنظیمات', 'cfg.none': 'تنظیمی پیدا نشد', 'cfg.close': 'بستن',
      'cfg.g.display': 'نمایش', 'cfg.g.trading': 'معاملات', 'cfg.g.alerts': 'هشدارها',
      'cfg.s.appearance': 'ظاهر', 'cfg.s.layout': 'چیدمان', 'cfg.s.chart': 'نمودار', 'cfg.s.fav': 'نوار علاقه‌مندی‌ها',
      'cfg.s.trade': 'پنل معامله', 'cfg.s.book': 'دفتر سفارش و معاملات', 'cfg.s.notif': 'اعلان‌ها', 'cfg.s.sounds': 'صداها',
      'cfg.theme': 'پوسته', 'cfg.th.light': 'روشن', 'cfg.th.dark': 'تیره', 'cfg.th.black': 'مشکی', 'cfg.th.retro': 'رتروویو', 'cfg.th.terminal': 'ترمینال', 'cfg.th.cvd': 'کم‌بینی رنگ',
      'cfg.language': 'زبان',
      'cfg.lay.side': 'جای پنل معامله', 'cfg.lay.left': 'چپ', 'cfg.lay.right': 'راست',
      'cfg.lay.reset': 'بازنشانی چیدمان', 'cfg.lay.resetHint': 'بازگرداندن پنل‌های پیش‌فرض صفحهٔ معامله', 'cfg.reset': 'بازنشانی',
      'cfg.ch.quick': 'معاملهٔ سریع روی نمودار', 'cfg.ch.quickHint': 'نواری روی نمودار برای باز کردن لانگ یا شورت مارکت با همان مسیر پنل سفارش',
      'cfg.ch.markers': 'نشانگرهای خرید و فروش', 'cfg.ch.markersHint': 'اجراهای شما روی نمودار',
      'cfg.ch.info': 'اطلاعات پوزیشن', 'cfg.ch.infoHint': 'برچسب ورود، سود و زیان و حد ضرر و سود پوزیشن‌ها',
      'cfg.fav.show': 'نمایش نوار علاقه‌مندی‌ها', 'cfg.fav.icon': 'نمایش آیکون', 'cfg.fav.name': 'نمایش نام', 'cfg.fav.price': 'نمایش قیمت', 'cfg.fav.change': 'نمایش تغییر ۲۴ساعته', 'cfg.fav.hideClosed': 'پنهان کردن بازارهای بسته',
      'cfg.tr.confirm': 'نمایش تأیید معامله', 'cfg.tr.confirmHint': 'بررسی هر سفارش پیش از ارسال',
      'cfg.bk.show': 'نمایش پنل دفتر سفارش و معاملات', 'cfg.bk.compact': 'فشرده', 'cfg.bk.flash': 'فلاش قیمت ردیف‌ها',
      'cfg.nt.position': 'جای اعلان‌ها', 'cfg.nt.tl': 'بالا چپ', 'cfg.nt.tr': 'بالا راست', 'cfg.nt.bl': 'پایین چپ', 'cfg.nt.br': 'پایین راست',
      'cfg.sd.on': 'صدای معاملات', 'cfg.sd.onHint': 'پخش صدا هنگام اجرا یا رد شدن سفارش', 'cfg.sd.volume': 'بلندی صدا',
      'cfg.sd.open': 'باز شدن پوزیشن', 'cfg.sd.openHint': 'سفارشی پوزیشن باز کرد', 'cfg.sd.order': 'ثبت سفارش', 'cfg.sd.orderHint': 'سفارش لیمیت یا استاپ پذیرفته شد',
      'cfg.sd.fail': 'رد شدن سفارش', 'cfg.sd.failHint': 'سفارش یا عملیاتی رد شد', 'cfg.sd.play': 'پخش',
      'cfg.snd.chime': 'زنگ', 'cfg.snd.pop': 'پاپ', 'cfg.snd.coin': 'سکه', 'cfg.snd.fall': 'افت', 'cfg.snd.alarm': 'آژیر', 'cfg.snd.buzz': 'وزوز',
    },
    ar: {
      'cfg.title': 'الإعدادات', 'cfg.open': 'إعدادات المنصة', 'cfg.search': 'ابحث في الإعدادات', 'cfg.none': 'لا توجد إعدادات مطابقة', 'cfg.close': 'إغلاق',
      'cfg.g.display': 'العرض', 'cfg.g.trading': 'التداول', 'cfg.g.alerts': 'التنبيهات',
      'cfg.s.appearance': 'المظهر', 'cfg.s.layout': 'التخطيط', 'cfg.s.chart': 'الرسم البياني', 'cfg.s.fav': 'شريط المفضلة',
      'cfg.s.trade': 'لوحة التداول', 'cfg.s.book': 'دفتر الأوامر والصفقات', 'cfg.s.notif': 'الإشعارات', 'cfg.s.sounds': 'الأصوات',
      'cfg.theme': 'السمة', 'cfg.th.light': 'فاتح', 'cfg.th.dark': 'داكن', 'cfg.th.black': 'أسود', 'cfg.th.retro': 'ريتروويف', 'cfg.th.terminal': 'الطرفية', 'cfg.th.cvd': 'قصور رؤية الألوان',
      'cfg.language': 'اللغة',
      'cfg.lay.side': 'موضع لوحة التداول', 'cfg.lay.left': 'يسار', 'cfg.lay.right': 'يمين',
      'cfg.lay.reset': 'إعادة ضبط التخطيط', 'cfg.lay.resetHint': 'استعادة اللوحات الافتراضية لصفحة التداول', 'cfg.reset': 'إعادة ضبط',
      'cfg.ch.quick': 'تداول سريع على الرسم', 'cfg.ch.quickHint': 'شريط على الرسم لفتح شراء أو بيع بسعر السوق عبر مسار لوحة الأوامر نفسه',
      'cfg.ch.markers': 'علامات الشراء والبيع', 'cfg.ch.markersHint': 'عمليات التنفيذ الخاصة بك على الرسم',
      'cfg.ch.info': 'معلومات المركز', 'cfg.ch.infoHint': 'تسميات الدخول والربح والخسارة والحماية لمراكزك',
      'cfg.fav.show': 'إظهار شريط المفضلة', 'cfg.fav.icon': 'إظهار الأيقونة', 'cfg.fav.name': 'إظهار الاسم', 'cfg.fav.price': 'إظهار السعر', 'cfg.fav.change': 'إظهار تغيّر 24 ساعة', 'cfg.fav.hideClosed': 'إخفاء الأسواق المغلقة',
      'cfg.tr.confirm': 'إظهار تأكيد التداول', 'cfg.tr.confirmHint': 'راجع كل أمر قبل إرساله',
      'cfg.bk.show': 'إظهار لوحة دفتر الأوامر والصفقات', 'cfg.bk.compact': 'مضغوط', 'cfg.bk.flash': 'وميض سعر الصفوف',
      'cfg.nt.position': 'موضع الإشعارات', 'cfg.nt.tl': 'أعلى اليسار', 'cfg.nt.tr': 'أعلى اليمين', 'cfg.nt.bl': 'أسفل اليسار', 'cfg.nt.br': 'أسفل اليمين',
      'cfg.sd.on': 'أصوات التداول', 'cfg.sd.onHint': 'تشغيل صوت عند تنفيذ أوامرك أو فشلها', 'cfg.sd.volume': 'مستوى الصوت',
      'cfg.sd.open': 'فتح مركز', 'cfg.sd.openHint': 'فتح أمرٌ مركزًا', 'cfg.sd.order': 'تقديم أمر', 'cfg.sd.orderHint': 'تم قبول أمر محدد أو وقف',
      'cfg.sd.fail': 'فشل الأمر', 'cfg.sd.failHint': 'تم رفض أمر أو إجراء', 'cfg.sd.play': 'تشغيل',
      'cfg.snd.chime': 'رنين', 'cfg.snd.pop': 'فرقعة', 'cfg.snd.coin': 'عملة', 'cfg.snd.fall': 'هبوط', 'cfg.snd.alarm': 'إنذار', 'cfg.snd.buzz': 'طنين',
    },
    ru: {
      'cfg.title': 'Настройки', 'cfg.open': 'Настройки терминала', 'cfg.search': 'Поиск настроек', 'cfg.none': 'Ничего не найдено', 'cfg.close': 'Закрыть',
      'cfg.g.display': 'Отображение', 'cfg.g.trading': 'Торговля', 'cfg.g.alerts': 'Оповещения',
      'cfg.s.appearance': 'Оформление', 'cfg.s.layout': 'Макет', 'cfg.s.chart': 'График', 'cfg.s.fav': 'Панель избранного',
      'cfg.s.trade': 'Панель сделки', 'cfg.s.book': 'Стакан и сделки', 'cfg.s.notif': 'Уведомления', 'cfg.s.sounds': 'Звуки',
      'cfg.theme': 'Тема', 'cfg.th.light': 'Светлая', 'cfg.th.dark': 'Тёмная', 'cfg.th.black': 'Чёрная', 'cfg.th.retro': 'Ретровейв', 'cfg.th.terminal': 'Терминал', 'cfg.th.cvd': 'Для нарушений цветовосприятия',
      'cfg.language': 'Язык',
      'cfg.lay.side': 'Положение панели сделки', 'cfg.lay.left': 'Слева', 'cfg.lay.right': 'Справа',
      'cfg.lay.reset': 'Сбросить макет', 'cfg.lay.resetHint': 'Вернуть панели торговой страницы по умолчанию', 'cfg.reset': 'Сбросить',
      'cfg.ch.quick': 'Быстрая сделка на графике', 'cfg.ch.quickHint': 'Панель на графике для открытия лонга или шорта по рынку тем же путём, что и панель ордера',
      'cfg.ch.markers': 'Маркеры покупок и продаж', 'cfg.ch.markersHint': 'Ваши исполнения на графике',
      'cfg.ch.info': 'Информация о позиции', 'cfg.ch.infoHint': 'Метки входа, PnL и защиты ваших позиций',
      'cfg.fav.show': 'Показывать панель избранного', 'cfg.fav.icon': 'Показывать значок', 'cfg.fav.name': 'Показывать название', 'cfg.fav.price': 'Показывать цену', 'cfg.fav.change': 'Показывать изменение за 24 ч', 'cfg.fav.hideClosed': 'Скрывать закрытые рынки',
      'cfg.tr.confirm': 'Подтверждение сделки', 'cfg.tr.confirmHint': 'Проверять каждый ордер перед отправкой',
      'cfg.bk.show': 'Показывать панель стакана и сделок', 'cfg.bk.compact': 'Компактно', 'cfg.bk.flash': 'Подсветка изменения цены',
      'cfg.nt.position': 'Положение уведомлений', 'cfg.nt.tl': 'Сверху слева', 'cfg.nt.tr': 'Сверху справа', 'cfg.nt.bl': 'Снизу слева', 'cfg.nt.br': 'Снизу справа',
      'cfg.sd.on': 'Звуки сделок', 'cfg.sd.onHint': 'Звук при исполнении или отклонении ордеров', 'cfg.sd.volume': 'Громкость',
      'cfg.sd.open': 'Позиция открыта', 'cfg.sd.openHint': 'Ордер открыл позицию', 'cfg.sd.order': 'Ордер размещён', 'cfg.sd.orderHint': 'Лимитный или стоп-ордер принят',
      'cfg.sd.fail': 'Ордер отклонён', 'cfg.sd.failHint': 'Ордер или действие отклонены', 'cfg.sd.play': 'Прослушать',
      'cfg.snd.chime': 'Колокольчик', 'cfg.snd.pop': 'Хлопок', 'cfg.snd.coin': 'Монета', 'cfg.snd.fall': 'Спад', 'cfg.snd.alarm': 'Тревога', 'cfg.snd.buzz': 'Зуммер',
    },
    'zh-CN': {
      'cfg.title': '设置', 'cfg.open': '终端设置', 'cfg.search': '搜索设置', 'cfg.none': '没有匹配的设置', 'cfg.close': '关闭',
      'cfg.g.display': '显示', 'cfg.g.trading': '交易', 'cfg.g.alerts': '提醒',
      'cfg.s.appearance': '外观', 'cfg.s.layout': '布局', 'cfg.s.chart': '图表', 'cfg.s.fav': '收藏栏',
      'cfg.s.trade': '交易面板', 'cfg.s.book': '订单簿与成交', 'cfg.s.notif': '通知', 'cfg.s.sounds': '声音',
      'cfg.theme': '主题', 'cfg.th.light': '浅色', 'cfg.th.dark': '深色', 'cfg.th.black': '纯黑', 'cfg.th.retro': '复古波', 'cfg.th.terminal': '终端', 'cfg.th.cvd': '色觉辅助',
      'cfg.language': '语言',
      'cfg.lay.side': '交易面板位置', 'cfg.lay.left': '左侧', 'cfg.lay.right': '右侧',
      'cfg.lay.reset': '重置布局', 'cfg.lay.resetHint': '恢复交易页面的默认面板', 'cfg.reset': '重置',
      'cfg.ch.quick': '图表快捷交易', 'cfg.ch.quickHint': '图表上的快捷栏，通过与订单面板相同的流程开立市价多单或空单',
      'cfg.ch.markers': '买卖标记', 'cfg.ch.markersHint': '在图表上显示您的成交',
      'cfg.ch.info': '持仓信息', 'cfg.ch.infoHint': '持仓的开仓价、盈亏和止盈止损标签',
      'cfg.fav.show': '显示收藏栏', 'cfg.fav.icon': '显示图标', 'cfg.fav.name': '显示名称', 'cfg.fav.price': '显示价格', 'cfg.fav.change': '显示24小时涨跌', 'cfg.fav.hideClosed': '隐藏已休市市场',
      'cfg.tr.confirm': '显示交易确认', 'cfg.tr.confirmHint': '每笔订单发送前先确认',
      'cfg.bk.show': '显示订单簿与成交面板', 'cfg.bk.compact': '紧凑', 'cfg.bk.flash': '价格变动闪烁',
      'cfg.nt.position': '通知位置', 'cfg.nt.tl': '左上', 'cfg.nt.tr': '右上', 'cfg.nt.bl': '左下', 'cfg.nt.br': '右下',
      'cfg.sd.on': '交易声音', 'cfg.sd.onHint': '订单成交或失败时播放声音', 'cfg.sd.volume': '音量',
      'cfg.sd.open': '开仓', 'cfg.sd.openHint': '订单开立了持仓', 'cfg.sd.order': '下单', 'cfg.sd.orderHint': '限价或止损订单已受理',
      'cfg.sd.fail': '订单失败', 'cfg.sd.failHint': '订单或操作被拒绝', 'cfg.sd.play': '试听',
      'cfg.snd.chime': '铃声', 'cfg.snd.pop': '轻响', 'cfg.snd.coin': '硬币', 'cfg.snd.fall': '下落', 'cfg.snd.alarm': '警报', 'cfg.snd.buzz': '蜂鸣',
    },
    es: {
      'cfg.title': 'Ajustes', 'cfg.open': 'Ajustes del terminal', 'cfg.search': 'Buscar ajustes', 'cfg.none': 'Ningún ajuste coincide', 'cfg.close': 'Cerrar',
      'cfg.g.display': 'Visualización', 'cfg.g.trading': 'Trading', 'cfg.g.alerts': 'Alertas',
      'cfg.s.appearance': 'Apariencia', 'cfg.s.layout': 'Diseño', 'cfg.s.chart': 'Gráfico', 'cfg.s.fav': 'Barra de favoritos',
      'cfg.s.trade': 'Panel de operación', 'cfg.s.book': 'Libro de órdenes y operaciones', 'cfg.s.notif': 'Notificaciones', 'cfg.s.sounds': 'Sonidos',
      'cfg.theme': 'Tema', 'cfg.th.light': 'Claro', 'cfg.th.dark': 'Oscuro', 'cfg.th.black': 'Negro', 'cfg.th.retro': 'Retrowave', 'cfg.th.terminal': 'Terminal', 'cfg.th.cvd': 'Deficiencia de visión del color',
      'cfg.language': 'Idioma',
      'cfg.lay.side': 'Posición del panel de operación', 'cfg.lay.left': 'Izquierda', 'cfg.lay.right': 'Derecha',
      'cfg.lay.reset': 'Restablecer diseño', 'cfg.lay.resetHint': 'Restaurar los paneles predeterminados de la página de trading', 'cfg.reset': 'Restablecer',
      'cfg.ch.quick': 'Operación rápida en el gráfico', 'cfg.ch.quickHint': 'Una barra en el gráfico para abrir un largo o corto a mercado con el mismo flujo que el panel de órdenes',
      'cfg.ch.markers': 'Marcadores de compra/venta', 'cfg.ch.markersHint': 'Tus ejecuciones en el gráfico',
      'cfg.ch.info': 'Información de la posición', 'cfg.ch.infoHint': 'Etiquetas de entrada, PnL y protección de tus posiciones',
      'cfg.fav.show': 'Mostrar barra de favoritos', 'cfg.fav.icon': 'Mostrar icono', 'cfg.fav.name': 'Mostrar nombre', 'cfg.fav.price': 'Mostrar precio', 'cfg.fav.change': 'Mostrar cambio 24 h', 'cfg.fav.hideClosed': 'Ocultar mercados cerrados',
      'cfg.tr.confirm': 'Mostrar confirmación de operación', 'cfg.tr.confirmHint': 'Revisa cada orden antes de enviarla',
      'cfg.bk.show': 'Mostrar panel de libro y operaciones', 'cfg.bk.compact': 'Compacto', 'cfg.bk.flash': 'Destello de precio en filas',
      'cfg.nt.position': 'Posición de las notificaciones', 'cfg.nt.tl': 'Arriba a la izquierda', 'cfg.nt.tr': 'Arriba a la derecha', 'cfg.nt.bl': 'Abajo a la izquierda', 'cfg.nt.br': 'Abajo a la derecha',
      'cfg.sd.on': 'Sonidos de operaciones', 'cfg.sd.onHint': 'Reproducir un sonido cuando tus órdenes se ejecutan o fallan', 'cfg.sd.volume': 'Volumen',
      'cfg.sd.open': 'Posición abierta', 'cfg.sd.openHint': 'Una orden abrió una posición', 'cfg.sd.order': 'Orden enviada', 'cfg.sd.orderHint': 'Se aceptó una orden límite o stop',
      'cfg.sd.fail': 'Orden fallida', 'cfg.sd.failHint': 'Se rechazó una orden o acción', 'cfg.sd.play': 'Reproducir',
      'cfg.snd.chime': 'Campanilla', 'cfg.snd.pop': 'Pop', 'cfg.snd.coin': 'Moneda', 'cfg.snd.fall': 'Caída', 'cfg.snd.alarm': 'Alarma', 'cfg.snd.buzz': 'Zumbido',
    },
    fr: {
      'cfg.title': 'Paramètres', 'cfg.open': 'Paramètres du terminal', 'cfg.search': 'Rechercher un paramètre', 'cfg.none': 'Aucun paramètre correspondant', 'cfg.close': 'Fermer',
      'cfg.g.display': 'Affichage', 'cfg.g.trading': 'Trading', 'cfg.g.alerts': 'Alertes',
      'cfg.s.appearance': 'Apparence', 'cfg.s.layout': 'Disposition', 'cfg.s.chart': 'Graphique', 'cfg.s.fav': 'Barre des favoris',
      'cfg.s.trade': 'Panneau d’ordre', 'cfg.s.book': 'Carnet d’ordres et transactions', 'cfg.s.notif': 'Notifications', 'cfg.s.sounds': 'Sons',
      'cfg.theme': 'Thème', 'cfg.th.light': 'Clair', 'cfg.th.dark': 'Sombre', 'cfg.th.black': 'Noir', 'cfg.th.retro': 'Retrowave', 'cfg.th.terminal': 'Terminal', 'cfg.th.cvd': 'Daltonisme',
      'cfg.language': 'Langue',
      'cfg.lay.side': 'Position du panneau d’ordre', 'cfg.lay.left': 'Gauche', 'cfg.lay.right': 'Droite',
      'cfg.lay.reset': 'Réinitialiser la disposition', 'cfg.lay.resetHint': 'Restaurer les panneaux par défaut de la page de trading', 'cfg.reset': 'Réinitialiser',
      'cfg.ch.quick': 'Trade rapide sur le graphique', 'cfg.ch.quickHint': 'Une barre sur le graphique pour ouvrir un long ou un short au marché par le même circuit que le panneau d’ordre',
      'cfg.ch.markers': 'Marqueurs d’achat/vente', 'cfg.ch.markersHint': 'Vos exécutions sur le graphique',
      'cfg.ch.info': 'Informations de position', 'cfg.ch.infoHint': 'Étiquettes d’entrée, de PnL et de protection de vos positions',
      'cfg.fav.show': 'Afficher la barre des favoris', 'cfg.fav.icon': 'Afficher l’icône', 'cfg.fav.name': 'Afficher le nom', 'cfg.fav.price': 'Afficher le prix', 'cfg.fav.change': 'Afficher la variation 24 h', 'cfg.fav.hideClosed': 'Masquer les marchés fermés',
      'cfg.tr.confirm': 'Afficher la confirmation d’ordre', 'cfg.tr.confirmHint': 'Vérifier chaque ordre avant l’envoi',
      'cfg.bk.show': 'Afficher le panneau carnet et transactions', 'cfg.bk.compact': 'Compact', 'cfg.bk.flash': 'Clignotement du prix des lignes',
      'cfg.nt.position': 'Position des notifications', 'cfg.nt.tl': 'En haut à gauche', 'cfg.nt.tr': 'En haut à droite', 'cfg.nt.bl': 'En bas à gauche', 'cfg.nt.br': 'En bas à droite',
      'cfg.sd.on': 'Sons de trading', 'cfg.sd.onHint': 'Jouer un son quand vos ordres s’exécutent ou échouent', 'cfg.sd.volume': 'Volume',
      'cfg.sd.open': 'Position ouverte', 'cfg.sd.openHint': 'Un ordre a ouvert une position', 'cfg.sd.order': 'Ordre passé', 'cfg.sd.orderHint': 'Un ordre limite ou stop a été accepté',
      'cfg.sd.fail': 'Ordre échoué', 'cfg.sd.failHint': 'Un ordre ou une action a été refusé', 'cfg.sd.play': 'Écouter',
      'cfg.snd.chime': 'Carillon', 'cfg.snd.pop': 'Pop', 'cfg.snd.coin': 'Pièce', 'cfg.snd.fall': 'Chute', 'cfg.snd.alarm': 'Alarme', 'cfg.snd.buzz': 'Bourdon',
    },
    de: {
      'cfg.title': 'Einstellungen', 'cfg.open': 'Terminal-Einstellungen', 'cfg.search': 'Einstellungen durchsuchen', 'cfg.none': 'Keine passenden Einstellungen', 'cfg.close': 'Schließen',
      'cfg.g.display': 'Anzeige', 'cfg.g.trading': 'Handel', 'cfg.g.alerts': 'Hinweise',
      'cfg.s.appearance': 'Darstellung', 'cfg.s.layout': 'Layout', 'cfg.s.chart': 'Chart', 'cfg.s.fav': 'Favoritenleiste',
      'cfg.s.trade': 'Handelspanel', 'cfg.s.book': 'Orderbuch & Trades', 'cfg.s.notif': 'Benachrichtigungen', 'cfg.s.sounds': 'Töne',
      'cfg.theme': 'Design', 'cfg.th.light': 'Hell', 'cfg.th.dark': 'Dunkel', 'cfg.th.black': 'Schwarz', 'cfg.th.retro': 'Retrowave', 'cfg.th.terminal': 'Terminal', 'cfg.th.cvd': 'Farbsehschwäche',
      'cfg.language': 'Sprache',
      'cfg.lay.side': 'Position des Handelspanels', 'cfg.lay.left': 'Links', 'cfg.lay.right': 'Rechts',
      'cfg.lay.reset': 'Layout zurücksetzen', 'cfg.lay.resetHint': 'Die Standardpanels der Handelsseite wiederherstellen', 'cfg.reset': 'Zurücksetzen',
      'cfg.ch.quick': 'Schnellhandel im Chart', 'cfg.ch.quickHint': 'Eine Leiste im Chart, um Long oder Short zum Marktpreis über denselben Ablauf wie das Orderpanel zu eröffnen',
      'cfg.ch.markers': 'Kauf-/Verkaufsmarker', 'cfg.ch.markersHint': 'Ihre Ausführungen im Chart',
      'cfg.ch.info': 'Positionsinformationen', 'cfg.ch.infoHint': 'Einstiegs-, PnL- und Schutzlabels Ihrer Positionen',
      'cfg.fav.show': 'Favoritenleiste anzeigen', 'cfg.fav.icon': 'Symbol anzeigen', 'cfg.fav.name': 'Namen anzeigen', 'cfg.fav.price': 'Preis anzeigen', 'cfg.fav.change': '24h-Änderung anzeigen', 'cfg.fav.hideClosed': 'Geschlossene Märkte ausblenden',
      'cfg.tr.confirm': 'Handelsbestätigung anzeigen', 'cfg.tr.confirmHint': 'Jede Order vor dem Senden prüfen',
      'cfg.bk.show': 'Orderbuch- und Tradepanel anzeigen', 'cfg.bk.compact': 'Kompakt', 'cfg.bk.flash': 'Preisaufblitzen der Zeilen',
      'cfg.nt.position': 'Position der Benachrichtigungen', 'cfg.nt.tl': 'Oben links', 'cfg.nt.tr': 'Oben rechts', 'cfg.nt.bl': 'Unten links', 'cfg.nt.br': 'Unten rechts',
      'cfg.sd.on': 'Handelstöne', 'cfg.sd.onHint': 'Einen Ton abspielen, wenn Orders ausgeführt werden oder fehlschlagen', 'cfg.sd.volume': 'Lautstärke',
      'cfg.sd.open': 'Position eröffnet', 'cfg.sd.openHint': 'Eine Order hat eine Position eröffnet', 'cfg.sd.order': 'Order platziert', 'cfg.sd.orderHint': 'Eine Limit- oder Stop-Order wurde angenommen',
      'cfg.sd.fail': 'Order fehlgeschlagen', 'cfg.sd.failHint': 'Eine Order oder Aktion wurde abgelehnt', 'cfg.sd.play': 'Abspielen',
      'cfg.snd.chime': 'Glocke', 'cfg.snd.pop': 'Pop', 'cfg.snd.coin': 'Münze', 'cfg.snd.fall': 'Abfall', 'cfg.snd.alarm': 'Alarm', 'cfg.snd.buzz': 'Summer',
    },
  };
  for (const [locale, labels] of Object.entries(STR)) { if (I18N[locale]) Object.assign(I18N[locale], labels); else I18N[locale] = Object.assign({}, STR.en, labels); }

  /* ---------------- model ---------------- */
  const DEFAULTS = Object.freeze({
    palette: 'dark', tradeSide: 'right', quickTrade: true,
    favShow: true, favIcon: true, favName: true, favPrice: true, favChange: false, favHideClosed: false,
    confirmTrades: true, bookShow: true, bookCompact: false, rowFlash: true,
    toastPos: 'br', sounds: false, volume: 70, sndOpen: 'chime', sndOrder: 'pop', sndFail: 'buzz',
  });
  const PALETTES = ['dark', 'black', 'retro', 'terminal', 'cvd'];
  const SOUNDS = ['chime', 'pop', 'coin', 'fall', 'alarm', 'buzz'];
  const ENUMS = { palette: PALETTES, tradeSide: ['left', 'right'], toastPos: ['tl', 'tr', 'bl', 'br'], sndOpen: SOUNDS, sndOrder: SOUNDS, sndFail: SOUNDS };
  const DOC = 'terminal-settings', KEY = 'of-terminal-settings';
  const sync = () => { const W = window.OpenfundChartWorkspace; return W && W.identity ? W : null; };

  function sanitize(raw) {
    const out = { ...DEFAULTS };
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, def] of Object.entries(DEFAULTS)) {
      const v = raw[k];
      if (ENUMS[k]) { if (ENUMS[k].includes(v)) out[k] = v; }
      else if (typeof def === 'boolean') { if (typeof v === 'boolean') out[k] = v; }
      else if (typeof def === 'number') { const n = Number(v); if (Number.isFinite(n)) out[k] = Math.max(0, Math.min(100, Math.round(n))); }
    }
    return out;
  }
  function read() {
    const W = sync();
    if (W) return sanitize(W.getDoc(DOC));
    try { return sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return sanitize(null); }
  }
  let CFG = read();
  function save() {
    const W = sync();
    if (W) W.saveDoc(DOC, { ...CFG });
    else { try { localStorage.setItem(KEY, JSON.stringify(CFG)); } catch (e) { /* storage full / private mode */ } }
  }
  function set(patch) { CFG = sanitize({ ...CFG, ...patch }); save(); apply(); paint(); }
  window.ofTerminalSettings = { get: () => ({ ...CFG }), set };

  /* ---------------- apply ---------------- */
  const isLight = () => doc.documentElement.dataset.theme === 'light';
  function apply() {
    const root = doc.documentElement, body = doc.body;
    if (CFG.palette === 'dark') root.removeAttribute('data-palette'); else root.setAttribute('data-palette', CFG.palette);
    /* the shell header follows the palette too */
    ask({ type: 'openfund-palette', palette: CFG.palette });
    try { B.chart && B.chart.setTheme(chartThemeName()); } catch (e) { /* chart not ready */ }
    body.dataset.tradeSide = CFG.tradeSide;
    body.toggleAttribute('data-hide-quick-trade', !CFG.quickTrade);
    body.toggleAttribute('data-hide-book', !CFG.bookShow);
    body.dataset.toastPos = CFG.toastPos;
    S.flashOn = CFG.rowFlash;
    const dense = $id('book-dense');
    if (dense && dense.checked !== CFG.bookCompact) { dense.checked = CFG.bookCompact; dense.dispatchEvent(new Event('change')); }
    try { renderFavStrip(); } catch (e) {}
    try { B.chart && B.chart.resize && B.chart.resize(); } catch (e) {}
  }

  /* the order panel keeps the compact checkbox; keep both in step */
  $id('book-dense')?.addEventListener('change', e => { if (e.isTrusted && CFG.bookCompact !== e.target.checked) { CFG = sanitize({ ...CFG, bookCompact: e.target.checked }); save(); } });

  /* 24h change for starred markets (only while the column is shown) */
  async function refreshFavChange() {
    if (!CFG.favShow || !CFG.favChange) return;
    const now = Date.now();
    for (const sym of [...S.favorites]) {
      const c = S.statsCache.get(sym);
      if (c && now - c.at < 180000) continue;
      try { const s = await board.stats24(sym); if (s) S.statsCache.set(sym, { data: s, at: Date.now() }); } catch (e) {}
    }
    try { paintFavPrices(); } catch (e) {}
  }
  setInterval(refreshFavChange, 60000);

  /* ---------------- trade confirmation off ----------------
     The review dialog still builds the exact request and its preview; with
     confirmation off it is kept out of sight and confirmed at once. If the
     submit fails, the dialog is revealed so the trader sees what happened. */
  const review = $id('review-dialog'), confirmBtn = $id('review-confirm');
  let autoConfirm = false;
  if (review && confirmBtn) {
    new MutationObserver(() => {
      if (!review.open) { review.style.visibility = ''; autoConfirm = false; return; }
      if (CFG.confirmTrades || autoConfirm) return;
      autoConfirm = true;
      review.style.visibility = 'hidden';
      queueMicrotask(() => confirmBtn.click());
    }).observe(review, { attributes: true, attributeFilter: ['open'] });
    new MutationObserver(() => {
      if (autoConfirm && review.open && !confirmBtn.disabled) { review.style.visibility = ''; }
    }).observe(confirmBtn, { attributes: true, attributeFilter: ['disabled'] });
  }

  /* ---------------- sounds (synthesized, no audio files) ---------------- */
  let audio = null;
  const TONES = {
    chime: [[880, 0, .18], [1320, .09, .28]], pop: [[620, 0, .07]], coin: [[988, 0, .08], [1319, .08, .22]],
    fall: [[660, 0, .12, 330]], alarm: [[880, 0, .12], [660, .14, .12], [880, .28, .12]], buzz: [[160, 0, .22, 140, 'sawtooth']],
  };
  function play(name) {
    const tone = TONES[name]; if (!tone) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const gainMax = Math.max(0, Math.min(1, CFG.volume / 100)) * 0.25, t0 = audio.currentTime + 0.01;
      for (const [freq, at, dur, to, type] of tone) {
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0 + at);
        if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + at + dur);
        gain.gain.setValueAtTime(0.0001, t0 + at);
        gain.gain.exponentialRampToValueAtTime(gainMax || 0.0001, t0 + at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        osc.connect(gain).connect(audio.destination);
        osc.start(t0 + at); osc.stop(t0 + at + dur + 0.02);
      }
    } catch (e) { /* audio unavailable */ }
  }
  /* trade outcomes already surface as toasts; the sound follows them */
  window.__ofToastHook = (text, kind) => {
    if (!CFG.sounds) return;
    if (text === t('toast.position')) play(CFG.sndOpen);
    else if (text === t('toast.order')) play(CFG.sndOrder);
    else if (kind === 'neg' || kind === 'error') play(CFG.sndFail);
  };

  /* ---------------- shell requests ---------------- */
  /* the workspace is an about:srcdoc document (location.origin is "null");
     it shares the shell's origin, so the shell's own origin is the target */
  const ask = msg => { try { if (window.parent && window.parent !== window) window.parent.postMessage(msg, window.parent.location.origin); } catch (e) {} };
  function chooseTheme(choice) {
    if (choice === 'light') { ask({ type: 'openfund-set-theme', theme: 'light' }); if (window.parent === window) setTheme('light'); return; }
    set({ palette: choice });
    if (isLight()) { ask({ type: 'openfund-set-theme', theme: 'dark' }); if (window.parent === window) setTheme('dark'); }
  }
  /* the shell answers a theme request with its display message */
  new MutationObserver(() => { apply(); paint(); }).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'lang'] });

  /* ---------------- dialog ---------------- */
  const ICON = {
    gear: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.9 4.6 1.7 1.7 0 0 0 9.93 3.04V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87 1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z"/></svg>',
    appearance: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="8" r="1"/>',
    layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16M3 10h12"/>',
    chart: '<path d="M4 19V5M4 19h16M7 15l4-4 3 3 5-6"/>',
    fav: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z"/>',
    trade: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
    notif: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    sounds: '<path d="M4 10v4h4l5 4V6L8 10H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    play: '<path d="M8 5v14l11-7L8 5Z" fill="currentColor"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
  };
  const svg = (name, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LANGS = [['en', 'English', 'EN'], ['es', 'Español', 'ES'], ['fr', 'Français', 'FR'], ['de', 'Deutsch', 'DE'], ['ru', 'Русский', 'RU'], ['zh-CN', '简体中文', '中文'], ['ar', 'العربية', 'AR'], ['fa', 'فارسی', 'FA']];
  const SECTIONS = [
    ['display', [['appearance', 'cfg.s.appearance'], ['layout', 'cfg.s.layout'], ['chart', 'cfg.s.chart'], ['fav', 'cfg.s.fav']]],
    ['trading', [['trade', 'cfg.s.trade'], ['book', 'cfg.s.book']]],
    ['alerts', [['notif', 'cfg.s.notif'], ['sounds', 'cfg.s.sounds']]],
  ];
  let current = 'appearance', query = '';

  const toggle = (key, label, hint) => `<div class="cfg-row" data-cfg-text="${e(t(label) + ' ' + (hint ? t(hint) : ''))}"><div class="cfg-txt"><span>${e(t(label))}</span>${hint ? `<small>${e(t(hint))}</small>` : ''}</div>`
    + `<label class="cfg-switch"><input class="uk-checkbox" type="checkbox" role="switch" data-cfg-bool="${key}"${CFG[key] ? ' checked' : ''} aria-label="${e(t(label))}"><i aria-hidden="true"></i></label></div>`;
  const themeCard = id => {
    const on = id === 'light' ? isLight() : (!isLight() && CFG.palette === id);
    return `<button type="button" class="uk-button uk-button-default cfg-card cfg-theme" data-cfg-theme="${id}" data-th="${id}" aria-pressed="${on}"><span class="cfg-thumb" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b><b></b></span><span>${e(t('cfg.th.' + id))}</span></button>`;
  };
  function sectionBody(id) {
    switch (id) {
      case 'appearance': return `<div class="cfg-group" data-cfg-text="${e(t('cfg.theme'))}"><h4>${e(t('cfg.theme'))}</h4><div class="cfg-cards cfg-cards-4">${['light', 'dark', 'black', 'retro', 'terminal', 'cvd'].map(themeCard).join('')}</div></div>`
        + `<div class="cfg-group" data-cfg-text="${e(t('cfg.language') + ' ' + LANGS.map(l => l[1]).join(' '))}"><h4>${e(t('cfg.language'))}</h4><div class="cfg-cards cfg-cards-3">${LANGS.map(([code, name, short]) => `<button type="button" class="uk-button uk-button-default cfg-card cfg-lang" data-cfg-lang="${code}" aria-pressed="${window.ofLang === code}" lang="${code}"><b>${e(short)}</b><span>${e(name)}</span></button>`).join('')}</div></div>`;
      case 'layout': return `<div class="cfg-group" data-cfg-text="${e(t('cfg.lay.side'))}"><h4>${e(t('cfg.lay.side'))}</h4><div class="cfg-cards cfg-cards-2">${['left', 'right'].map(side => `<button type="button" class="uk-button uk-button-default cfg-card cfg-side" data-cfg-side="${side}" aria-pressed="${CFG.tradeSide === side}"><span class="cfg-side-art ${side}" aria-hidden="true"><i></i><b></b></span><span>${e(t('cfg.lay.' + side))}</span></button>`).join('')}</div></div>`
        + `<div class="cfg-row" data-cfg-text="${e(t('cfg.lay.reset') + ' ' + t('cfg.lay.resetHint'))}"><div class="cfg-txt"><span>${e(t('cfg.lay.reset'))}</span><small>${e(t('cfg.lay.resetHint'))}</small></div><button type="button" class="uk-button uk-button-default uk-button-small" data-cfg-reset-layout>${e(t('cfg.reset'))}</button></div>`;
      case 'chart': return toggle('quickTrade', 'cfg.ch.quick', 'cfg.ch.quickHint')
        + `<div class="cfg-row" data-cfg-text="${e(t('cfg.ch.markers') + ' ' + t('cfg.ch.markersHint'))}"><div class="cfg-txt"><span>${e(t('cfg.ch.markers'))}</span><small>${e(t('cfg.ch.markersHint'))}</small></div><label class="cfg-switch"><input class="uk-checkbox" type="checkbox" role="switch" data-cfg-pref="showExecMarkers"${tradingPrefs().showExecMarkers ? ' checked' : ''} aria-label="${e(t('cfg.ch.markers'))}"><i aria-hidden="true"></i></label></div>`
        + `<div class="cfg-row" data-cfg-text="${e(t('cfg.ch.info') + ' ' + t('cfg.ch.infoHint'))}"><div class="cfg-txt"><span>${e(t('cfg.ch.info'))}</span><small>${e(t('cfg.ch.infoHint'))}</small></div><label class="cfg-switch"><input class="uk-checkbox" type="checkbox" role="switch" data-cfg-pref="showPositionInfo"${tradingPrefs().showPositionInfo ? ' checked' : ''} aria-label="${e(t('cfg.ch.info'))}"><i aria-hidden="true"></i></label></div>`;
      case 'fav': return toggle('favShow', 'cfg.fav.show') + toggle('favIcon', 'cfg.fav.icon') + toggle('favName', 'cfg.fav.name') + toggle('favPrice', 'cfg.fav.price') + toggle('favChange', 'cfg.fav.change') + toggle('favHideClosed', 'cfg.fav.hideClosed');
      case 'trade': return toggle('confirmTrades', 'cfg.tr.confirm', 'cfg.tr.confirmHint');
      case 'book': return toggle('bookShow', 'cfg.bk.show') + toggle('bookCompact', 'cfg.bk.compact') + toggle('rowFlash', 'cfg.bk.flash');
      case 'notif': return `<div class="cfg-group" data-cfg-text="${e(t('cfg.nt.position'))}"><h4>${e(t('cfg.nt.position'))}</h4><div class="cfg-cards cfg-cards-4">${['tl', 'tr', 'bl', 'br'].map(p => `<button type="button" class="uk-button uk-button-default cfg-card cfg-pos" data-cfg-toast="${p}" aria-pressed="${CFG.toastPos === p}"><span class="cfg-pos-art ${p}" aria-hidden="true"><i></i></span><span>${e(t('cfg.nt.' + p))}</span></button>`).join('')}</div></div>`;
      case 'sounds': {
        const sel = (key, label, hint) => `<div class="cfg-row${CFG.sounds ? '' : ' off'}" data-cfg-text="${e(t(label) + ' ' + t(hint))}"><div class="cfg-txt"><span>${e(t(label))}</span><small>${e(t(hint))}</small></div><div class="cfg-snd">`
          + `<button type="button" class="uk-icon-button cfg-play" data-cfg-play="${key}" aria-label="${e(t('cfg.sd.play') + ' · ' + t(label))}"${CFG.sounds ? '' : ' disabled'}>${svg('play', 12)}</button>`
          + `<select class="uk-select uk-form-small" data-cfg-sound="${key}" aria-label="${e(t(label))}"${CFG.sounds ? '' : ' disabled'}>${SOUNDS.map(s => `<option value="${s}"${CFG[key] === s ? ' selected' : ''}>${e(t('cfg.snd.' + s))}</option>`).join('')}</select></div></div>`;
        return toggle('sounds', 'cfg.sd.on', 'cfg.sd.onHint')
          + `<div class="cfg-row${CFG.sounds ? '' : ' off'}" data-cfg-text="${e(t('cfg.sd.volume'))}"><div class="cfg-txt"><span>${e(t('cfg.sd.volume'))}</span></div><div class="cfg-vol">${svg('sounds', 14)}<input class="uk-range" type="range" min="0" max="100" step="5" value="${CFG.volume}" data-cfg-volume aria-label="${e(t('cfg.sd.volume'))}"${CFG.sounds ? '' : ' disabled'}><output>${CFG.volume}%</output></div></div>`
          + sel('sndOpen', 'cfg.sd.open', 'cfg.sd.openHint') + sel('sndOrder', 'cfg.sd.order', 'cfg.sd.orderHint') + sel('sndFail', 'cfg.sd.fail', 'cfg.sd.failHint');
      }
    }
    return '';
  }
  const label = id => SECTIONS.flatMap(g => g[1]).find(s => s[0] === id)[1];

  const dlg = doc.createElement('dialog');
  dlg.id = 'cfg-dialog';
  dlg.className = 'cfg-dialog';
  dlg.setAttribute('aria-labelledby', 'cfg-heading');
  dlg.dataset.noStaticI18n = '';
  doc.body.appendChild(dlg);

  function paint() {
    if (!dlg.open) return;
    const q = query.trim().toLowerCase();
    let nav = '', main = '';
    for (const [group, items] of SECTIONS) {
      const matches = items.filter(([id, key]) => !q || t(key).toLowerCase().includes(q) || sectionBody(id).toLowerCase().includes(q));
      if (!matches.length) continue;
      nav += `<p class="cfg-group-h">${e(t('cfg.g.' + group))}</p>` + matches.map(([id, key]) => `<button type="button" class="uk-button uk-button-text cfg-nav-item" data-cfg-section="${id}" aria-current="${!q && id === current ? 'page' : 'false'}">${svg(id)}<span>${e(t(key))}</span></button>`).join('');
      if (q) main += matches.map(([id, key]) => `<h3 class="cfg-sub">${e(t(key))}</h3><div class="cfg-panel">${sectionBody(id)}</div>`).join('');
    }
    if (!q) main = `<div class="cfg-panel">${sectionBody(current)}</div>`;
    if (!nav) main = `<p class="cfg-none">${e(t('cfg.none'))}</p>`;
    const focusSearch = doc.activeElement && doc.activeElement.matches && doc.activeElement.matches('[data-cfg-search]');
    dlg.innerHTML = `<div class="cfg-shell"><aside class="cfg-nav"><label class="cfg-search">${svg('search', 14)}<input class="uk-input uk-form-small" type="search" data-cfg-search placeholder="${e(t('cfg.search'))}" aria-label="${e(t('cfg.search'))}" value="${e(query)}"></label><nav aria-label="${e(t('cfg.title'))}">${nav}</nav></aside>`
      + `<section class="cfg-main"><header><h2 id="cfg-heading">${e(q ? t('cfg.title') : t(label(current)))}</h2><button type="button" class="uk-icon-button cfg-close" data-cfg-close aria-label="${e(t('cfg.close'))}">${svg('close', 16)}</button></header><div class="cfg-body">${main}</div></section></div>`;
    if (focusSearch) { const s = dlg.querySelector('[data-cfg-search]'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  }
  function open() { query = ''; dlg.showModal(); paint(); dlg.querySelector('[data-cfg-section][aria-current="page"]')?.focus(); }

  dlg.addEventListener('click', ev => {
    if (ev.target === dlg) { dlg.close(); return; }
    const b = ev.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-cfg-close')) dlg.close();
    else if (b.dataset.cfgSection) { current = b.dataset.cfgSection; query = ''; paint(); dlg.querySelector(`[data-cfg-section="${current}"]`)?.focus(); }
    else if (b.dataset.cfgTheme) chooseTheme(b.dataset.cfgTheme);
    else if (b.dataset.cfgLang && b.dataset.cfgLang !== window.ofLang) { ask({ type: 'openfund-set-locale', locale: b.dataset.cfgLang }); if (window.parent === window) setLang(b.dataset.cfgLang); }
    else if (b.dataset.cfgSide) set({ tradeSide: b.dataset.cfgSide });
    else if (b.dataset.cfgToast) { set({ toastPos: b.dataset.cfgToast }); toast(t('cfg.nt.' + b.dataset.cfgToast), 'info'); }
    else if (b.hasAttribute('data-cfg-reset-layout')) set({ tradeSide: DEFAULTS.tradeSide, bookShow: true, quickTrade: true });
    else if (b.dataset.cfgPlay) play(CFG[b.dataset.cfgPlay]);
  });
  dlg.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.cfgBool) set({ [el.dataset.cfgBool]: el.checked });
    else if (el.dataset.cfgPref) { setTradingPrefs({ [el.dataset.cfgPref]: el.checked, ...(el.dataset.cfgPref === 'showPositionInfo' ? { hiddenInfo: [] } : {}) }); }
    else if (el.dataset.cfgSound) { set({ [el.dataset.cfgSound]: el.value }); play(el.value); }
    else if (el.hasAttribute('data-cfg-volume')) { set({ volume: Number(el.value) }); play(CFG.sndOpen); }
  });
  dlg.addEventListener('input', ev => {
    const el = ev.target;
    if (el.hasAttribute('data-cfg-search')) { query = el.value; paint(); }
    else if (el.hasAttribute('data-cfg-volume')) { const o = el.parentElement.querySelector('output'); if (o) o.textContent = el.value + '%'; }
  });

  /* gear button at the end of the market bar */
  const bar = doc.querySelector('.market-bar');
  if (bar) {
    const gear = doc.createElement('button');
    gear.type = 'button';
    gear.id = 'cfg-open';
    gear.className = 'uk-icon-button cfg-gear';
    gear.innerHTML = ICON.gear;
    const labelGear = () => { gear.setAttribute('aria-label', t('cfg.open')); gear.title = t('cfg.open'); };
    labelGear();
    new MutationObserver(labelGear).observe(doc.documentElement, { attributes: true, attributeFilter: ['lang'] });
    gear.addEventListener('click', open);
    bar.appendChild(gear);
  }

  /* first paint from the local copy; the wallet's server copy once hydrated */
  apply();
  Promise.resolve(window.OpenfundChartWorkspace && window.OpenfundChartWorkspace.ready).then(() => { CFG = read(); apply(); paint(); }).catch(() => {});
  window.addEventListener('of-chart-workspace-remote', ev => { if (ev.detail && ev.detail.scope === 'doc:' + DOC) { CFG = read(); apply(); paint(); } });
})();

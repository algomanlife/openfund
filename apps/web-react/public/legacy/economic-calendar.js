/* Same-origin, informational only. Provider strings are rendered as text. */
(function () {
  'use strict';
  const labels = {};
  const keys = ['loading','unavailable','retry','from','to','currency','impact','all','high','medium','low','holiday','unknown','time','event','actual','forecast','previous','empty','stale','source','updated','coverage','original','notice','truncated'];
  const rows = {
    en: ['Loading calendar…','Calendar unavailable','Refresh','From','To','Currency','Impact','All','High','Medium','Low','Holiday','Unknown','Time','Event','Actual','Forecast','Previous','No events in this range','Stale data','Source','Last successful update','Incomplete coverage','Original title','Informational only. Trading news rules use separately verified coverage.','Narrow the range to see all events.'],
    fa: ['در حال بارگذاری تقویم…','تقویم در دسترس نیست','تازه‌سازی','از','تا','ارز','اهمیت','همه','زیاد','متوسط','کم','تعطیلی','نامشخص','زمان','رویداد','واقعی','پیش‌بینی','قبلی','رویدادی در این بازه نیست','دادهٔ قدیمی','منبع','آخرین به‌روزرسانی موفق','پوشش ناقص','عنوان اصلی','صرفاً اطلاع‌رسانی؛ قوانین خبری معامله از پوشش جداگانهٔ تأییدشده استفاده می‌کنند.','برای دیدن همهٔ رویدادها بازه را کوتاه کنید.'],
    ar: ['جارٍ تحميل التقويم…','التقويم غير متاح','تحديث','من','إلى','العملة','الأهمية','الكل','عالية','متوسطة','منخفضة','عطلة','غير معروف','الوقت','الحدث','الفعلي','المتوقع','السابق','لا أحداث في هذه الفترة','بيانات قديمة','المصدر','آخر تحديث ناجح','تغطية غير مكتملة','العنوان الأصلي','للمعلومات فقط. قواعد الأخبار تعتمد تغطية منفصلة ومعتمدة.','قلّص الفترة لعرض كل الأحداث.'],
    ru: ['Загрузка календаря…','Календарь недоступен','Обновить','С','По','Валюта','Влияние','Все','Высокое','Среднее','Низкое','Праздник','Неизвестно','Время','Событие','Факт','Прогноз','Предыдущее','Нет событий за период','Устаревшие данные','Источник','Последнее успешное обновление','Неполное покрытие','Исходное название','Только для информации. Торговые правила используют отдельно проверенные данные.','Сократите период для просмотра всех событий.'],
    'zh-CN': ['正在加载日历…','日历不可用','刷新','从','至','货币','影响','全部','高','中','低','假日','未知','时间','事件','实际值','预测值','前值','此时间范围内无事件','数据已过期','来源','上次成功更新','覆盖不完整','原始标题','仅供参考。交易新闻规则使用单独验证的数据。','请缩小范围以查看全部事件。'],
    es: ['Cargando calendario…','Calendario no disponible','Actualizar','Desde','Hasta','Divisa','Impacto','Todos','Alto','Medio','Bajo','Festivo','Desconocido','Hora','Evento','Actual','Previsión','Anterior','Sin eventos en este intervalo','Datos antiguos','Fuente','Última actualización correcta','Cobertura incompleta','Título original','Solo informativo. Las reglas de noticias usan cobertura verificada por separado.','Reduzca el intervalo para ver todos los eventos.'],
    fr: ['Chargement du calendrier…','Calendrier indisponible','Actualiser','Du','Au','Devise','Impact','Tous','Élevé','Moyen','Faible','Jour férié','Inconnu','Heure','Événement','Réel','Prévision','Précédent','Aucun événement sur cette période','Données anciennes','Source','Dernière mise à jour réussie','Couverture incomplète','Titre original','À titre informatif. Les règles utilisent une couverture vérifiée séparément.','Réduisez la période pour voir tous les événements.'],
    de: ['Kalender wird geladen…','Kalender nicht verfügbar','Aktualisieren','Von','Bis','Währung','Einfluss','Alle','Hoch','Mittel','Niedrig','Feiertag','Unbekannt','Zeit','Ereignis','Ist','Prognose','Vorher','Keine Ereignisse im Zeitraum','Veraltete Daten','Quelle','Letzte erfolgreiche Aktualisierung','Unvollständige Abdeckung','Originaltitel','Nur zur Information. Nachrichtenregeln verwenden separat geprüfte Daten.','Zeitraum verkürzen, um alle Ereignisse zu sehen.']
  };
  for (const [locale, values] of Object.entries(rows)) labels[locale] = Object.fromEntries(keys.map((key, i) => ['news.' + key, values[i]]));
  function mount(host, status, { locale = 'en', t, fetch: request = window.fetch.bind(window), now = () => new Date() } = {}) {
    let lang = locale, abort = null, sequence = 0, destroyed = false;
    const RTL = ['fa', 'ar'];
    /* the panel follows the reading direction of its locale even inside the
       terminal's fixed left-to-right workspace grid */
    const orient = () => { host.dir = RTL.includes(lang) ? 'rtl' : 'ltr'; host.classList.add('calendar-root'); };
    orient();
    const el = (tag, text, parent) => { const node = document.createElement(tag); if (text != null) node.textContent = text; parent?.append(node); return node; };
    const copy = key => t?.('news.' + key) || labels[lang]?.['news.' + key] || labels.en['news.' + key];
    const date = value => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short', timeZoneName: undefined }).format(new Date(value));
    const dayLabel = value => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(value));
    const clock = value => new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
    const IMPACTS = ['high', 'medium', 'low', 'holiday'];
    const day = value => { const d = new Date(value); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
    const initial = now();
    host.replaceChildren();
    const form = el('form', null, host); form.className = 'calendar-filters';
    const refresh = el('button', null, form); refresh.type = 'submit'; refresh.className = 'uk-button uk-button-primary calendar-refresh';
    refresh.innerHTML = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false"><path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.6h-3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const refreshText = el('span', copy('retry'), refresh);
    const controls = {};
    const captions = [];
    function field(key, type) {
      const label = el('label', null, form), caption = el('span', copy(key), label);
      label.className = 'calendar-field calendar-field-' + key; caption.className = 'calendar-caption';
      const input = el(type === 'select' ? 'select' : 'input', null, label);
      if (type !== 'select') input.type = type;
      captions.push([caption, key]); controls[key] = input; return input;
    }
    const from = field('from', 'date'), to = field('to', 'date');
    from.value = day(initial.getTime() - 7 * 86400000); to.value = day(initial.getTime() + 7 * 86400000);
    const currency = field('currency', 'select'), impact = field('impact', 'select');
    const currencies = ['', 'USD','EUR','GBP','JPY','CHF','CAD','AUD','NZD','CNY'];
    for (const value of currencies) { const option = el('option', value || copy('all'), currency); option.value = value; }
    for (const value of ['', 'high','medium','low','holiday','unknown']) { const option = el('option', copy(value || 'all'), impact); option.value = value; }
    const info = el('div', null, host); info.className = 'calendar-info';
    const notice = el('p', copy('notice'), info); notice.className = 'calendar-notice';
    const metadata = el('div', null, info); metadata.className = 'calendar-metadata';
    const zone = el('small', new Intl.DateTimeFormat().resolvedOptions().timeZone, info); zone.dir = 'ltr'; zone.className = 'calendar-zone';
    const scroll = el('div', null, host); scroll.className = 'calendar-scroll'; scroll.tabIndex = 0; scroll.setAttribute('role','region');
    scroll.setAttribute('aria-label', copy('event'));
    const table = el('table', null, scroll), head = el('thead', null, table), header = el('tr', null, head);
    table.className = 'calendar-table';
    const columns = ['time','currency','impact','event','actual','forecast','previous'];
    const headings = columns.map(key => { const th = el('th', copy(key), header); th.scope = 'col'; th.className = 'col-' + key; return th; });
    const body = el('tbody', null, table);
    function state(key) { status.dataset.state = key; status.textContent = copy(key); }
    async function load() {
      const id = ++sequence; abort?.abort(); abort = new AbortController();
      const controller = abort;
      const timer = setTimeout(() => controller.abort(), 12000);
      refresh.disabled = true; host.dataset.loading = 'true'; state('loading');
      // Clear older range immediately: failed filters must not show mislabeled rows.
      body.replaceChildren(); metadata.replaceChildren();
      try {
        if (!from.value || !to.value) throw Error('invalid range');
        const start = new Date(from.value + 'T00:00:00'), end = new Date(to.value + 'T00:00:00');
        end.setDate(end.getDate() + 1);
        const query = new URLSearchParams({ from: start.toISOString(), to: end.toISOString(), locale: lang });
        if (currency.value) query.set('currency', currency.value);
        if (impact.value) query.set('impact', impact.value);
        const response = await request('/api/calendar/events?' + query, { signal: abort.signal, credentials: 'omit', cache: 'no-store' });
        if (!response.ok) throw Error('unavailable');
        const data = await response.json();
        if (id !== sequence || destroyed) return;
        if (!['ready','stale'].includes(data.state) || data.scope !== 'informational' || !Array.isArray(data.events)) throw Error('invalid data');
        status.textContent = data.state === 'stale' ? copy('stale') : '';
        status.dataset.state = data.state;
        if (!data.coverage?.requestedRangeCovered) el('p', copy('coverage'), metadata);
        if (data.truncated) el('p', copy('truncated'), metadata);
        if (data.lastSuccessfulAt) el('p', copy('updated') + ': ' + date(data.lastSuccessfulAt), metadata);
        if (data.source) {
          const source = el('p', copy('source') + ': ', metadata);
          const url = new URL(data.source.url);
          if (url.protocol === 'https:' && !url.username && !url.password) {
            const link = el('a', data.source.name, source); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer';
          }
        }
        if (!data.events.length) { const tr = el('tr', null, body); const td = el('td', copy('empty'), tr); td.colSpan = columns.length; }
        let lastDay = '';
        for (const event of data.events) {
          const today = day(new Date(event.startsAt).getTime()), dayStart = today !== lastDay;
          lastDay = today;
          const tr = el('tr', null, body);
          if (dayStart) tr.classList.add('day-start');
          const impactKey = IMPACTS.includes(event.impact) ? event.impact : 'unknown';
          tr.dataset.impact = impactKey;
          const values = [date(event.startsAt), event.currency, copy(impactKey), event.title, event.actual ?? '—', event.forecast ?? '—', event.previous ?? '—'];
          values.forEach((value, index) => {
            const td = el('td', null, tr); td.className = 'col-' + columns[index];
            if (index === 0) { td.title = value; if (dayStart) el('small', dayLabel(event.startsAt), td).className = 'calendar-dayname'; const time = el('time', clock(event.startsAt), td); time.dateTime = event.startsAt; time.dir = 'ltr'; const full = el('span', value, td); full.className = 'calendar-sr'; return; }
            if (index === 1) { td.dir = 'ltr'; el('span', value, td).className = 'calendar-ccy'; return; }
            if (index === 2) { const pill = el('span', null, td); pill.className = 'calendar-impact'; pill.dataset.impact = impactKey; const bars = el('i', null, pill); bars.setAttribute('aria-hidden', 'true'); el('b', null, bars); el('b', null, bars); el('b', null, bars); el('span', value, pill); return; }
            td.textContent = value;
            if ([4,5,6].includes(index)) { td.dir = 'ltr'; if (value === '—') td.classList.add('is-empty'); }
            if (index === 3 && event.titleLocale === 'original' && lang !== 'en') el('small', ' · ' + copy('original'), td);
            if (index === 3 && event.description) el('small', event.description, td);
          });
        }
      } catch (_) { if (id === sequence && !destroyed) { body.replaceChildren(); metadata.replaceChildren(); state('unavailable'); } }
      finally { clearTimeout(timer); if (id === sequence && !destroyed) { refresh.disabled = false; delete host.dataset.loading; } }
    }
    form.addEventListener('submit', event => { event.preventDefault(); load(); });
    return {
      load,
      setLocale(value) {
        lang = labels[value] ? value : 'en'; orient();
        for (const [caption, key] of captions) caption.textContent = copy(key);
        headings.forEach((th, i) => { th.textContent = copy(columns[i]); });
        currency.options[0].textContent = copy('all');
        [...impact.options].forEach(option => { option.textContent = copy(option.value || 'all'); });
        refreshText.textContent = copy('retry'); notice.textContent = copy('notice');
        scroll.setAttribute('aria-label', copy('event')); load();
      },
      destroy() { destroyed = true; sequence++; abort?.abort(); host.replaceChildren(); status.textContent = ''; }
    };
  }
  window.OpenfundCalendar = Object.freeze({ labels, mount });
})();

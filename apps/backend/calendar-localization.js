/* Curated economic terminology, not inferred event data. Proper names and
   observation values stay unchanged. Unknown source copy remains explicit. */
import { historicalTerms } from './calendar-historical-terms.js'
const locales = ['fa', 'ar', 'ru', 'zh-CN', 'es', 'fr', 'de']
const dictionary = {
  ...historicalTerms,
  'Parliamentary Election': ['انتخابات پارلمانی','الانتخابات البرلمانية','Парламентские выборы','议会选举','Elecciones parlamentarias','Élections législatives','Parlamentswahl'],
  'CPI': ['شاخص قیمت مصرف‌کننده','مؤشر أسعار المستهلك','Индекс потребительских цен','消费者价格指数','Índice de precios al consumidor','Indice des prix à la consommation','Verbraucherpreisindex'],
  'PPI': ['شاخص قیمت تولیدکننده','مؤشر أسعار المنتجين','Индекс цен производителей','生产者价格指数','Índice de precios al productor','Indice des prix à la production','Erzeugerpreisindex'],
  'GDP': ['تولید ناخالص داخلی','الناتج المحلي الإجمالي','ВВП','国内生产总值','PIB','PIB','BIP'],
  'Manufacturing PMI': ['شاخص مدیران خرید تولید','مؤشر مديري المشتريات الصناعي','Производственный PMI','制造业采购经理指数','PMI manufacturero','PMI manufacturier','Einkaufsmanagerindex Industrie'],
  'Non-Manufacturing PMI': ['شاخص مدیران خرید غیرتولیدی','مؤشر مديري المشتريات غير الصناعي','Непроизводственный PMI','非制造业采购经理指数','PMI no manufacturero','PMI non manufacturier','Einkaufsmanagerindex Nichtindustrie'],
  'Services PMI': ['شاخص مدیران خرید خدمات','مؤشر مديري المشتريات للخدمات','PMI сферы услуг','服务业采购经理指数','PMI de servicios','PMI des services','Einkaufsmanagerindex Dienstleistungen'],
  'Construction PMI': ['شاخص مدیران خرید ساخت‌وساز','مؤشر مديري مشتريات البناء','Строительный PMI','建筑业采购经理指数','PMI de construcción','PMI de la construction','Einkaufsmanagerindex Bau'],
  'Industrial Production': ['تولید صنعتی','الإنتاج الصناعي','Промышленное производство','工业产出','Producción industrial','Production industrielle','Industrieproduktion'],
  'Retail Sales': ['فروش خرده‌فروشی','مبيعات التجزئة','Розничные продажи','零售销售','Ventas minoristas','Ventes au détail','Einzelhandelsumsätze'],
  'Inflation Gauge': ['سنجش تورم','مقياس التضخم','Индикатор инфляции','通胀指标','Indicador de inflación','Indicateur d’inflation','Inflationsindikator'],
  'Business Confidence': ['اعتماد کسب‌وکار','ثقة الأعمال','Деловая уверенность','商业信心','Confianza empresarial','Confiance des entreprises','Geschäftsvertrauen'],
  'Company Operating Profits': ['سود عملیاتی شرکت‌ها','الأرباح التشغيلية للشركات','Операционная прибыль компаний','企业营业利润','Beneficios operativos empresariales','Bénéfices opérationnels des entreprises','Betriebsgewinne der Unternehmen'],
  'Household Spending': ['مخارج خانوار','إنفاق الأسر','Расходы домохозяйств','家庭支出','Gasto de los hogares','Dépenses des ménages','Haushaltsausgaben'],
  'Private Sector Credit': ['اعتبار بخش خصوصی','ائتمان القطاع الخاص','Кредитование частного сектора','私营部门信贷','Crédito al sector privado','Crédit au secteur privé','Kredite an den Privatsektor'],
  'Housing Starts': ['شروع ساخت مسکن','بدء بناء المساكن','Начатое строительство жилья','新屋开工','Inicio de viviendas','Mises en chantier','Baubeginne'],
  'Import Prices': ['قیمت واردات','أسعار الواردات','Цены на импорт','进口价格','Precios de importación','Prix à l’importation','Importpreise'],
  'Economic Barometer': ['فشارسنج اقتصادی','المقياس الاقتصادي','Экономический барометр','经济景气指标','Barómetro económico','Baromètre économique','Konjunkturbarometer'],
  'M4 Money Supply': ['عرضه پول M4','المعروض النقدي M4','Денежная масса M4','M4货币供应量','Oferta monetaria M4','Masse monétaire M4','Geldmenge M4'],
  'Mortgage Approvals': ['تأییدیه وام مسکن','الموافقات على الرهن العقاري','Одобрения ипотечных кредитов','抵押贷款批准数','Hipotecas aprobadas','Approbations de prêts immobiliers','Hypothekengenehmigungen'],
  'Net Lending to Individuals': ['خالص وام‌دهی به افراد','صافي الإقراض للأفراد','Чистое кредитование физических лиц','个人净贷款','Préstamos netos a particulares','Prêts nets aux particuliers','Nettokredite an Privatpersonen'],
  'Unemployment Rate': ['نرخ بیکاری','معدل البطالة','Уровень безработицы','失业率','Tasa de desempleo','Taux de chômage','Arbeitslosenquote'],
  'Capital Spending': ['مخارج سرمایه‌ای','الإنفاق الرأسمالي','Капитальные расходы','资本支出','Gasto de capital','Dépenses d’investissement','Investitionsausgaben'],
  'Shop Price Index': ['شاخص قیمت فروشگاهی','مؤشر أسعار المتاجر','Индекс цен в магазинах','商店价格指数','Índice de precios en tiendas','Indice des prix en magasin','Ladenpreisindex'],
  'Building Approvals': ['مجوزهای ساخت','تصاريح البناء','Разрешения на строительство','建筑批准数','Permisos de construcción','Permis de construire','Baugenehmigungen'],
  'Building Consents': ['مجوزهای ساخت','موافقات البناء','Разрешения на строительство','建筑许可','Autorizaciones de construcción','Autorisations de construire','Baubewilligungen'],
  'Current Account': ['حساب جاری','الحساب الجاري','Текущий счёт','经常账户','Cuenta corriente','Compte courant','Leistungsbilanz'],
  'Commodity Prices': ['قیمت کالاها','أسعار السلع','Цены на сырьё','大宗商品价格','Precios de materias primas','Prix des matières premières','Rohstoffpreise'],
  'HPI': ['شاخص قیمت مسکن','مؤشر أسعار المساكن','Индекс цен на жильё','房价指数','Índice de precios de vivienda','Indice des prix immobiliers','Hauspreisindex'],
  'Job Openings': ['فرصت‌های شغلی','فرص العمل الشاغرة','Число вакансий','职位空缺','Ofertas de empleo','Offres d’emploi','Offene Stellen'],
  'Construction Spending': ['مخارج ساخت‌وساز','الإنفاق على البناء','Расходы на строительство','建筑支出','Gasto en construcción','Dépenses de construction','Bauausgaben'],
  'Manufacturing Prices': ['قیمت‌های تولید','الأسعار الصناعية','Цены в производстве','制造业价格','Precios manufactureros','Prix manufacturiers','Preise im verarbeitenden Gewerbe'],
  'Economic Optimism': ['خوش‌بینی اقتصادی','التفاؤل الاقتصادي','Экономический оптимизм','经济乐观指数','Optimismo económico','Optimisme économique','Wirtschaftsoptimismus'],
  'Total Vehicle Sales': ['کل فروش خودرو','إجمالي مبيعات المركبات','Общие продажи автомобилей','汽车总销量','Ventas totales de vehículos','Ventes totales de véhicules','Gesamtfahrzeugverkäufe'],
  'Price Index': ['شاخص قیمت','مؤشر الأسعار','Индекс цен','价格指数','Índice de precios','Indice des prix','Preisindex'],
  'Weekly Statistical Bulletin': ['گزارش آماری هفتگی','النشرة الإحصائية الأسبوعية','Еженедельный статистический бюллетень','每周统计公报','Boletín estadístico semanal','Bulletin statistique hebdomadaire','Wöchentlicher Statistikbericht'],
  'Overseas Trade Index': ['شاخص تجارت خارجی','مؤشر التجارة الخارجية','Индекс внешней торговли','对外贸易指数','Índice de comercio exterior','Indice du commerce extérieur','Außenhandelsindex'],
  'Monetary Base': ['پایه پولی','القاعدة النقدية','Денежная база','货币基础','Base monetaria','Base monétaire','Geldbasis'],
  'Consumer Confidence': ['اعتماد مصرف‌کننده','ثقة المستهلك','Потребительская уверенность','消费者信心','Confianza del consumidor','Confiance des consommateurs','Verbrauchervertrauen'],
  'Gov Budget Balance': ['تراز بودجه دولت','رصيد الموازنة الحكومية','Баланс государственного бюджета','政府预算收支','Saldo presupuestario público','Solde budgétaire public','Staatlicher Haushaltssaldo'],
  'Unemployment Change': ['تغییر تعداد بیکاران','التغير في البطالة','Изменение числа безработных','失业人数变化','Variación del desempleo','Variation du chômage','Veränderung der Arbeitslosenzahl'],
  'Non-Farm Employment Change': ['تغییر اشتغال غیرکشاورزی','التغير في الوظائف غير الزراعية','Изменение занятости вне сельского хозяйства','非农就业人数变化','Variación del empleo no agrícola','Variation de l’emploi non agricole','Beschäftigungsänderung außerhalb der Landwirtschaft'],
  'Crude Oil Inventories': ['ذخایر نفت خام','مخزونات النفط الخام','Запасы сырой нефти','原油库存','Inventarios de petróleo crudo','Stocks de pétrole brut','Rohöllagerbestände'],
  'Goods Trade Balance': ['تراز تجارت کالا','الميزان التجاري للسلع','Торговый баланс товаров','商品贸易差额','Balanza comercial de bienes','Balance commerciale des biens','Warenhandelsbilanz'],
  '10-y Bond Auction': ['حراج اوراق ده‌ساله','مزاد سندات لعشر سنوات','Аукцион 10-летних облигаций','10年期国债拍卖','Subasta de bonos a 10 años','Adjudication d’obligations à 10 ans','Auktion zehnjähriger Anleihen'],
  'Job Cuts': ['کاهش فرصت‌های شغلی','خفض الوظائف','Сокращение рабочих мест','裁员人数','Recortes de empleo','Suppressions d’emplois','Stellenabbau'],
  'Labor Productivity': ['بهره‌وری نیروی کار','إنتاجية العمل','Производительность труда','劳动生产率','Productividad laboral','Productivité du travail','Arbeitsproduktivität'],
  'Unemployment Claims': ['درخواست‌های بیمه بیکاری','طلبات إعانة البطالة','Заявки на пособие по безработице','失业救济申请','Solicitudes de subsidio de desempleo','Demandes d’allocations chômage','Anträge auf Arbeitslosenhilfe'],
  'Factory Orders': ['سفارش‌های کارخانه','طلبات المصانع','Заводские заказы','工厂订单','Pedidos de fábrica','Commandes à l’industrie','Fabrikaufträge'],
  'Natural Gas Storage': ['ذخایر گاز طبیعی','مخزونات الغاز الطبيعي','Запасы природного газа','天然气库存','Reservas de gas natural','Stocks de gaz naturel','Erdgasspeicherbestände'],
  'Employment Change': ['تغییر اشتغال','التغير في التوظيف','Изменение занятости','就业人数变化','Variación del empleo','Variation de l’emploi','Beschäftigungsänderung'],
  'Average Hourly Earnings': ['میانگین دستمزد ساعتی','متوسط الأجور بالساعة','Средняя почасовая зарплата','平均时薪','Ingresos medios por hora','Salaire horaire moyen','Durchschnittliche Stundenlöhne'],
  'Consumer Sentiment': ['احساسات مصرف‌کننده','معنويات المستهلك','Потребительские настроения','消费者信心指数','Sentimiento del consumidor','Sentiment des consommateurs','Verbraucherstimmung'],
  'Inflation Expectations': ['انتظارات تورمی','توقعات التضخم','Инфляционные ожидания','通胀预期','Expectativas de inflación','Anticipations d’inflation','Inflationserwartungen'],
  'PMI': ['شاخص مدیران خرید','مؤشر مديري المشتريات','Индекс деловой активности','采购经理指数','Índice de gestores de compras','Indice des directeurs d’achat','Einkaufsmanagerindex'],
  'Meetings': ['نشست‌ها','اجتماعات','Заседания','会议','Reuniones','Réunions','Sitzungen'],
  'Economic Summit': ['نشست اقتصادی','القمة الاقتصادية','Экономический саммит','经济峰会','Cumbre económica','Sommet économique','Wirtschaftsgipfel'],
  'Inflation Letter': ['نامه تورمی','رسالة التضخم','Письмо об инфляции','通胀公开信','Carta sobre la inflación','Lettre sur l’inflation','Inflationsbrief'],
  'Bank Holiday': ['تعطیلی بانکی','عطلة مصرفية','Банковский выходной','银行假日','Festivo bancario','Jour férié bancaire','Bankfeiertag'],
}
const modifiers = {
  Advance: ['پیش‌برآورد','أولي','Предварительный','初步','Avance','Estimation anticipée','Erstschätzung'],
  Revised: ['بازبینی‌شده','مراجع','Пересмотренный','修正','Revisado','Révisé','Revidiert'],
  Flash: ['برآورد سریع','تقدير سريع','Экспресс-оценка','初步快报','Avance rápido','Estimation flash','Schnellschätzung'],
  Trimmed: ['میانگین تعدیل‌شده','متوسط مشذب','Усечённый','截尾均值','Media recortada','Moyenne tronquée','Getrimmter Mittelwert'],
  'Trimmed Mean': ['میانگین تعدیل‌شده','متوسط مشذب','Усечённое среднее','截尾均值','Media recortada','Moyenne tronquée','Getrimmter Mittelwert'],
  Common: ['مشترک','مشترك','Общий','共同','Común','Commun','Gemeinsam'],
  Median: ['میانه','وسيط','Медианный','中位数','Mediana','Médian','Median'],
  National: ['ملی','وطني','Национальный','全国','Nacional','National','National'],
  Tokyo: ['توکیو','طوكيو','Токио','东京','Tokio','Tokyo','Tokio'],
  Belgian: ['بلژیک','بلجيكا','Бельгия','比利时','Bélgica','Belgique','Belgien'],
  Quarterly: ['فصلی','ربع سنوي','Квартальный','季度','Trimestral','Trimestriel','Vierteljährlich'],
  German: ['آلمان','ألمانيا','Германия','德国','Alemania','Allemagne','Deutschland'],
  Italian: ['ایتالیا','إيطاليا','Италия','意大利','Italia','Italie','Italien'],
  French: ['فرانسه','فرنسا','Франция','法国','Francia','France','Frankreich'],
  Spanish: ['اسپانیا','إسبانيا','Испания','西班牙','España','Espagne','Spanien'],
  Prelim: ['مقدماتی','أولي','Предварительный','初值','Preliminar','Préliminaire','Vorläufig'],
  Final: ['نهایی','نهائي','Окончательный','终值','Final','Définitif','Endgültig'],
  Core: ['هسته','أساسي','Базовый','核心','Subyacente','Sous-jacent','Kern'],
  Monthly: ['ماهانه','شهري','Месячный','月度','Mensual','Mensuel','Monatlich'],
  'Flash Estimate': ['برآورد اولیه','تقدير أولي','Предварительная оценка','初步估值','Estimación inicial','Estimation rapide','Schnellschätzung'],
}
const roles = {
  'Gov Council Member': ['عضو شورای حکام','عضو مجلس المحافظين','Член совета управляющих','理事会成员','Miembro del consejo de gobierno','Membre du conseil des gouverneurs','Mitglied des Zentralbankrats'],
  'Gov Board Member': ['عضو هیئت حکام','عضو مجلس الإدارة','Член правления','理事会成员','Miembro de la junta de gobierno','Membre du directoire','Direktoriumsmitglied'],
  'Deputy Gov': ['معاون رئیس بانک مرکزی','نائب محافظ البنك المركزي','Заместитель главы ЦБ','央行副行长','Subgobernador','Sous-gouverneur','Stellvertretender Zentralbankchef'],
  'Assist Gov': ['دستیار رئیس بانک مرکزی','مساعد محافظ البنك المركزي','Помощник главы ЦБ','央行助理行长','Gobernador adjunto','Gouverneur adjoint','Assistierender Zentralbankchef'],
  'Chairman': ['رئیس','رئيس','Председатель','主席','Presidente','Président','Vorsitzender'],
  'Gov': ['رئیس بانک مرکزی','محافظ البنك المركزي','Глава центрального банка','央行行长','Gobernador','Gouverneur','Zentralbankchef'],
  'President-Designate': ['رئیس منتخب','الرئيس المعيّن','Назначенный президент','候任行长','Presidente designado','Président désigné','Designierter Präsident'],
  'President': ['رئیس','رئيس','Президент','行长','Presidente','Président','Präsident'],
  'Member': ['عضو','عضو','Член','委员','Miembro','Membre','Mitglied'],
  'Treasury Sec': ['وزیر خزانه‌داری','وزير الخزانة','Министр финансов','财政部长','Secretario del Tesoro','Secrétaire au Trésor','Finanzminister'],
  'Speaks': ['سخنرانی','خطاب','Выступление','讲话','Discurso','Discours','Rede'],
}

export function calendarTitleTranslations(title) {
  if (typeof title !== 'string') return {}
  let value = title, period = '', trailing = null
  const parts = []
  const frequency = value.match(/ (m\/m|y\/y|q\/q|q\/y|3m\/3m|3m\/y|ytd\/y)$/)
  if (frequency) { period = frequency[1]; value = value.slice(0, -frequency[0].length) }
  for (;;) {
    const key = Object.keys(modifiers).filter(k => k !== 'Flash Estimate').sort((a,b) => b.length - a.length).find(k => value.startsWith(k + ' '))
    if (!key) break
    parts.push(modifiers[key]); value = value.slice(key.length + 1)
  }
  if (value.endsWith(' Flash Estimate')) { trailing = modifiers['Flash Estimate']; value = value.slice(0, -15) }
  const speech = value.match(/^(?:(BOJ|BOC|BOE|RBNZ|SNB|ECB|RBA|MPC|FOMC|Buba|Fed) )?(Gov Council Member|Gov Board Member|Deputy Gov|Assist Gov|Gov|President-Designate|President|Chairman|Member|Treasury Sec) (.+) Speaks$/)
  let prefix = ''
  const maturity = value.match(/^(\d+-y) (Bond Auction|Loan Prime Rate)$/)
  if (maturity) { prefix = maturity[1]; value = maturity[2] }
  if (!dictionary[value] && !speech) {
    const brand = value.match(/^(S&P\/CS Composite-20|Cleveland Fed|Empire State|BusinessNZ|Richmond|Westpac|Rightmove|Sentix|Philly Fed|OPEC-JMMC|OPEC|MI|ANZ|KOF|BRC|RatingDog|Nationwide|Chicago|ISM|JOLTS|RCM\/TIPP|Omdia|GDT|API|ADP|Challenger|Ivey|UoM|CBI|ifo|GfK|UBS|CB|RBNZ|BOC|BOJ|RBA|FOMC|ECB|BOE|SNB|MPC|Lloyds|SECO|NAB|NFIB|RICS|HMRC|EU|ZEW|NAHB|TIC|Buba|NBB|NBS|FPC|BSI|Tankan|Eurogroup|ECOFIN|G20|G7) (.+)$/)
    if (brand) { prefix = brand[1]; value = brand[2] }
  }
  while (!dictionary[value] && !speech) {
    const key = Object.keys(modifiers).filter(k => k !== 'Flash Estimate').sort((a,b) => b.length - a.length).find(k => value.startsWith(k + ' '))
    if (!key) break
    parts.push(modifiers[key]); value = value.slice(key.length + 1)
  }
  if (!dictionary[value] && !speech) return {}
  return Object.fromEntries(locales.map((locale, i) => [locale,
    [...parts.map(p => p[i]), ...(speech ? [roles.Speaks[i], speech[1], roles[speech[2]][i], speech[3]]
      : [prefix, dictionary[value][i]]), trailing?.[i], period ? '(' + period + ')' : ''].filter(Boolean).join(' · ')]))
}

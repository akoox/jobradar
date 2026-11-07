export let language='ru';
try{language=localStorage.getItem('jobradar-language')==='en'?'en':'ru';}catch{}
const ru={
 'Hide navigation menu':'Скрыть меню','Toggle navigation menu':'Показать или скрыть меню',
 'Exclude countries':'Исключить страны','Clear exclusions':'Очистить исключения','Choose countries to exclude':'Выбрать страны для исключения','Search countries':'Найти страну','No countries found':'Страны не найдены','No countries excluded':'Страны не исключены','Include again':'Вернуть в поиск','Except':'Исключено:',
 'Hide listings mentioning these countries, including multi-location roles. Worldwide roles without a named country remain visible.':'Скрываем вакансии с указанными странами, в том числе с несколькими локациями. Worldwide без конкретной страны остаются в поиске.',
 'This location is also excluded. Exclusions take priority; change the location or remove its exclusion.':'Выбранная локация также исключена. Исключения имеют приоритет: измени локацию или убери страну из исключений.',
 'Profile':'Профиль',
 'Your career, your direction.':'Твоя карьера. Твой маршрут.','Skills, goals and preparation in your profile.':'Навыки, цели и темп подготовки — в профиле.','Open profile':'Открыть профиль',
 'Part-time jobs':'Неполный день',
 'Difficulty & preparation':'Сложность и подготовка',
 'Difficulty & preparation is an approximate 1–100 entry-barrier score from qualification sections, role level, experience, technology depth and a small curated employer adjustment. It is not an offer probability. Required and preferred qualifications are treated separately. Preparation ranges depend on your selected starting point and weekly hours; they exclude degrees and professional experience requirements.':'Порог входа 1–100 — приблизительная оценка по требованиям, уровню роли, опыту и стеку с небольшой поправкой за категорию компании. Это не вероятность оффера. Обязательные и предпочтительные условия разделены. Срок зависит от выбранного уровня и часов в неделю; получение диплома и коммерческого опыта в него не входят.',

 'All supported countries':'Все страны','Role category':'Направление','Language / technology':'Язык / технология','Mobile development':'Мобильная разработка','Hardware & embedded':'Hardware и embedded','Quant & trading':'Quant и трейдинг','IT & networks':'IT и сети',
 'United States':'США','Canada':'Канада','Australia':'Австралия','New Zealand':'Новая Зеландия','Singapore':'Сингапур','India':'Индия','Japan':'Япония','South Korea':'Южная Корея','United Arab Emirates':'ОАЭ','Saudi Arabia':'Саудовская Аравия','Hong Kong':'Гонконг','Taiwan':'Тайвань','China':'Китай','Malaysia':'Малайзия','Indonesia':'Индонезия','Philippines':'Филиппины','Vietnam':'Вьетнам','Thailand':'Таиланд','Brazil':'Бразилия','Mexico':'Мексика','Argentina':'Аргентина','Chile':'Чили','Colombia':'Колумбия','South Africa':'ЮАР','Egypt':'Египет','Georgia':'Грузия','Armenia':'Армения','Kazakhstan':'Казахстан',
 'Tech careers worldwide':'IT-вакансии по всему миру','Discover IT, ML & AI roles worldwide.':'IT, разработка, кибербезопасность и AI по всему миру.',
 'Cybersecurity':'Кибербезопасность',
 'More skills in job details':'Остальные навыки в подробностях вакансии',
 'Main navigation':'Основная навигация','Estimated from the listing, not interview difficulty':'Оценка по требованиям вакансии','Insufficient experience information':'Недостаточно сведений об опыте','Insufficient experience information.':'Недостаточно сведений об опыте.',
 'Discover':'Вакансии','Internships':'Стажировки','Saved':'Избранное','Saved jobs':'Избранное','Alerts':'Уведомления','Job alerts':'Уведомления',
 'Workspace':'Мой поиск','Your workspace':'Мой поиск','Sources & estimates':'Источники и оценки','English · Europe':'Европа · Израиль · Remote',
 'Europe & remote':'Европа, Израиль и удалённо','Europe · Israel · remote':'Европа · Израиль · Remote','English listings. Full details, right here in Telegram.':'Вакансии на английском, перевод на русский и все требования внутри Telegram.',
 'Connected with Telegram':'Подключено к Telegram','Telegram job finder':'Поиск работы в Telegram','Interface language':'Язык интерфейса','Switch color theme':'Сменить тему',
 'BIG IDEAS. REAL OPPORTUNITIES.':'ТВОЙ ТАЛАНТ. НОВЫЕ ВОЗМОЖНОСТИ.','Your next move,':'Твой следующий шаг','in tech.':'в мире технологий.',
 'Discover IT, ML & AI roles across Europe.':'IT, ML и AI в Европе, Израиле и удалённо.','From your first internship to your next big leap.':'От первой стажировки до новой карьерной высоты.',
 'Opportunities for you':'Найди свою следующую роль','Find a role that feels like your next chapter.':'Сначала требования. Потом решение.',
 'A great place to start.':'Начни с хорошей стажировки.','Internships and early hands-on experience.':'Практический опыт и первые шаги в профессии.',
 'Your shortlist.':'Твои избранные вакансии.','The roles you want to come back to.':'Возможности, к которым хочется вернуться.','Internship focus':'Приоритет стажировкам',
 'Job title, skill or company…':'Роль, навык или компания…','Search vacancies':'Поиск вакансий','Clear search':'Очистить поиск','Filters':'Фильтры','Role categories':'Направления',
 'All roles':'Все направления','All tech roles':'Все IT-направления','ML & AI':'ML и AI','Data':'Данные','Software':'Разработка','Cloud & DevOps':'Cloud и DevOps','Security':'Безопасность','QA & Testing':'QA и тестирование','Product & Design':'Продукт и дизайн',
 'Any':'Любой','Internship':'Стажировка','Apprenticeship':'Практика','Full-time':'Полная занятость','Part-time':'Частичная занятость','Contract':'Контракт','Not specified':'Не указано',
 'Intern / Apprentice':'Стажёр','Junior':'Junior','Mid-level':'Middle','Senior':'Senior','Lead / Staff':'Lead / Staff','Remote':'Удалённо','Hybrid':'Гибрид','On-site':'Офис',
 'Top tier':'Ведущая компания','Established':'Известная компания','Emerging':'Растущая компания','Unrated':'Без оценки','Entry':'Начальный','Intermediate':'Средний','Advanced':'Высокий',
 'Internships first':'Стажировки сначала','Recently published / updated':'Недавно опубликованы / обновлены','Company prestige':'Престиж компании','Difficulty: low to high':'По возрастанию сложности',
 'Any date':'За всё время','Last 7 days':'За 7 дней','Last 30 days':'За 30 дней','Last 90 days':'За 90 дней',
 'Anywhere in Europe':'Европа и Израиль','Europe & Israel':'Европа и Израиль','United Kingdom':'Великобритания','Germany':'Германия','France':'Франция','Netherlands':'Нидерланды','Ireland':'Ирландия','Spain':'Испания','Portugal':'Португалия','Switzerland':'Швейцария','Italy':'Италия','Poland':'Польша','Sweden':'Швеция','Denmark':'Дания','Norway':'Норвегия','Finland':'Финляндия','Belgium':'Бельгия','Austria':'Австрия','Czechia':'Чехия','Estonia':'Эстония','Latvia':'Латвия','Lithuania':'Литва','Romania':'Румыния','Hungary':'Венгрия','Greece':'Греция','Ukraine':'Украина','Bulgaria':'Болгария','Croatia':'Хорватия','Serbia':'Сербия','Slovenia':'Словения','Slovakia':'Словакия','Luxembourg':'Люксембург','Malta':'Мальта','Cyprus':'Кипр','Iceland':'Исландия','Albania':'Албания','Bosnia & Herzegovina':'Босния и Герцеговина','Montenegro':'Черногория','North Macedonia':'Северная Македония','Moldova':'Молдова','Türkiye':'Турция','Israel':'Израиль',
 'Finding your matches…':'Ищем подходящие вакансии…','Finding your next opportunity…':'Загружаем новые возможности…','opportunity':'вакансия','opportunities':'вакансий','internships':'стажировок',' matching your search':' по твоему запросу','Sort:':'Сортировка:','Sort vacancies':'Сортировать вакансии',
 'Read full requirements inside the app':'Все требования внутри приложения','Salary not disclosed':'Зарплата не указана','Not disclosed':'Не указана','Date not provided':'Дата не указана','today':'сегодня','Updated today':'Обновлено сегодня',
 'Load more opportunities':'Показать ещё вакансии','Read every vacancy in full, without leaving Telegram.':'Читай вакансии целиком, не выходя из Telegram.',
 'A shortlist worth building.':'Собери свой список вакансий.','Tap the bookmark on any role to keep it here.':'Нажми закладку на вакансии, чтобы сохранить её здесь.',
 'No matches just yet.':'Совпадений пока нет.','Try a broader keyword or relax your filters. There may be opportunities just outside this search.':'Попробуй другой запрос или более широкие фильтры.',
 'Explore opportunities':'Смотреть вакансии','Reset filters':'Сбросить фильтры',"We couldn't load these roles.":'Не удалось загрузить вакансии.','Try again':'Попробовать ещё раз','Please try again.':'Попробуй ещё раз.',
 'Filters could not be synced. Try again.':'Не удалось сохранить фильтры. Попробуй ещё раз.',
 'Your Telegram workspace':'Твой поиск в Telegram','Your shortlist, always with you.':'Избранное всегда под рукой.','Open Job Radar from the bot to sync saved jobs, filters and alerts with your Telegram account.':'Открой Job Radar через бота, чтобы сохранять вакансии, фильтры и получать уведомления.',
 'Open in Telegram':'Открыть в Telegram','Added to your shortlist':'Вакансия сохранена','Removed from your shortlist':'Вакансия удалена из избранного','Save job':'Сохранить вакансию','Unsave job':'Убрать из избранного',
 'Make it your kind of role':'Настрой поиск под себя','Location':'Локация','Employment type':'Тип занятости','Experience level':'Уровень опыта','Work mode':'Формат работы','Estimated difficulty':'Оценка сложности','Publication / update date':'Дата публикации / обновления','Sort order':'Сортировка',
 'Curated company tiers, not official rankings.':'Оценка компании составлена вручную.','Based on listing requirements, not interviews.':'Оценка основана на требованиях вакансии.',
 "Country filters include that country's listings and worldwide remote roles. Remote jobs can still have visa and timezone restrictions.":'Фильтр страны включает вакансии этой страны и удалённые роли по всему миру. Проверь условия работы, визы и часовые пояса.',
 'Reset':'Сбросить','Show opportunities':'Показать вакансии','Close':'Закрыть','Opportunity details':'Подробности вакансии','Vacancy sections':'Разделы вакансии',
 'Requirements':'Требования','Tasks':'Задачи','Details':'Детали','Full text':'Полный текст','YOUR FIT FOR THIS ROLE':'ЧТО НУЖНО ДЛЯ ЭТОЙ РОЛИ','Original qualifications from the listing.':'Требования из исходного объявления.',
 'Candidate-related excerpts. The source has no separate requirements section.':'Фрагменты об опыте кандидата: отдельного раздела требований в источнике нет.',
 'The source does not clearly specify qualifications. Check the complete text below.':'Чёткие требования не выделены. Они могут быть в полном тексте ниже.',
 'Read full text here':'Читать полный текст',"What you’ll do":'Чем предстоит заниматься','Practical details':'Практические детали','Salary':'Зарплата','Skills mentioned in the listing':'Навыки из объявления',
 'No skills extracted; see the full description below.':'Навыки не выделены. Проверь полное описание.','Difficulty estimate:':'Оценка сложности:','Full job description':'Полное описание вакансии','Company, benefits & complete original text':'Компания, условия и весь исходный текст',
 'Original listing':'Оригинальное объявление','Done reading':'Готово','Published':'Опубликовано','Updated':'Обновлено','Published / republished':'Опубликовано / переопубликовано','Not provided':'Нет данных',
 'This is your saved snapshot. The role is no longer in the latest source catalog.':'Это сохранённая версия. Вакансии больше нет в текущем каталоге.',
 'Good roles. Less scrolling.':'Хорошие вакансии без лишнего поиска.','Let your next opportunity come to you.':'Пусть новые возможности находят тебя.',
 'New job alerts':'Новые вакансии','Get new matching opportunities in this Telegram chat. Existing jobs won\'t flood your inbox.':'Получай новые совпадения в этом чате Telegram. Уже существующие вакансии не будут отправлены заново.',
 'Your alert preferences':'Твои условия поиска','Alerts use your current search and filters, shared with the bot.':'Уведомления учитывают текущий запрос и фильтры бота.','Edit preferences':'Изменить условия',
 'A considered pace':'Без лишних уведомлений','Sources refresh every six hours. New matches arrive in small batches, and every card links back to its source. Full descriptions are available in the app.':'Источники обновляются каждые 6 часов, Himalayas — раз в сутки. Новые совпадения приходят небольшими порциями. Полный текст доступен в приложении.',
 "Make sure you've pressed Start in the bot before enabling alerts. You can also use /alerts off in the chat.":'Перед включением уведомлений нажми Start у бота. Команда /alerts off отключит их.',
 'Sources, privacy & how estimates work':'Источники, приватность и оценки','Alerts enabled for new matches':'Уведомления о новых совпадениях включены','Alerts paused':'Уведомления выключены',
 'A clearer picture.':'Откуда приходят вакансии.','Know where your opportunities and estimates come from.':'Источники, свежесть данных и принципы оценки.','Connected job sources':'Подключённые источники',
 'English tech jobs in European locations, plus remote roles explicitly open to Europe or worldwide. Sources refresh at most every six hours.':'Англоязычные IT-вакансии Европы и Израиля, а также подходящая удалённая работа. Большинство источников обновляются каждые 6 часов, Himalayas — раз в сутки.',
 'No successful fetch yet':'Источник ещё не загружен','Honest estimates':'Как читать оценки','Difficulty':'Сложность',
 "is a manually curated tier. It isn't a verified ranking or a Glassdoor rating.":'определён вручную. Это не официальный рейтинг и не оценка Glassdoor.',
 "estimates use seniority, experience and qualification mentions. They don't predict interview difficulty or hiring odds. A preferred PhD can raise the estimate.":'оценивается по опыту и квалификации в тексте. Это не прогноз сложности собеседования или шансов на оффер.',
 'are original excerpts, not generated summaries. Read the complete description in the vacancy panel to distinguish required and preferred criteria.':'взяты из оригинала. В полном тексте можно отличить обязательные условия от пожеланий.',
 'Some sources provide an update date rather than a publication date. Unknown fields remain unspecified.':'Некоторые источники показывают дату обновления вместо публикации. Отсутствующие данные мы не придумываем.',
 'Your workspace, your data':'Твои настройки и данные','Deleting your workspace stops alerts and removes your saved roles and preferences. Backups may retain older data.':'Удаление отключит уведомления и удалит избранное и настройки. Старые данные могут оставаться в резервных копиях.',
 'Delete my workspace':'Удалить мои данные','Delete your workspace?':'Удалить твои данные?','A fresh start.':'Начать заново.',
 'Your saved jobs, preferences and alert history will be removed. Alerts will stop. You can build a new workspace anytime.':'Избранное, настройки и история уведомлений будут удалены. Ты сможешь начать новый поиск в любой момент.',
 'Keep workspace':'Оставить данные','Delete workspace':'Удалить данные','Workspace deleted. Alerts stopped.':'Данные удалены. Уведомления отключены.',
 "Let's reconnect.":'Давай восстановим соединение.','Open the bot in Telegram':'Открыть бота в Telegram',
 'Translate to Russian':'Перевести на русский','Original English':'Оригинал EN','Russian translation':'Перевод RU','Translating…':'Переводим…',
 'Machine translation. Check the original for important requirements.':'Машинный перевод. Важные требования проверь в оригинале.',
 'Free translation limit reached. Untranslated sections remain in English.':'Бесплатный лимит исчерпан. Непереведённые части остаются на английском.',
 'Translation temporarily unavailable. The original is preserved.':'Перевод временно недоступен. Оригинал сохранён.',
 'Free on-demand translation, cached for later readers.':'Бесплатный перевод по запросу. Готовые фрагменты сохраняются для следующих читателей.',
 'Translation & source credits':'Перевод и источники данных','Translation allowance is shared: up to 5,000 new characters per day. Cached translations do not use it.':'Бесплатная квота общая: до 5 000 новых символов в день. Готовые переводы её не расходуют.',
 'Machine translation:':'Машинный перевод:','Job data:':'Данные вакансий:','and company careers.':'и карьерные страницы компаний.',
 'Europe, Israel & remote':'Европа, Израиль и удалённо','Discover IT, ML & AI roles in Europe & Israel.':'IT, ML и AI в Европе, Израиле и удалённо.',
 'Continue translation':'Продолжить перевод',
 'Translation is busy. Please try again shortly.':'Перевод уже выполняется. Попробуй через минуту.',
 'Reopen the Mini App from Telegram to refresh your session.':'Открой приложение заново через Telegram, чтобы обновить сессию.',
 'Open this app inside Telegram to use your account.':'Открой приложение внутри Telegram, чтобы использовать свой аккаунт.',
 'This listing is no longer in the current catalog.':'Этой вакансии больше нет в текущем каталоге.'
};
export function t(text){return language==='ru'?(ru[text]||text):text;}
const originalText=new WeakMap(),originalAttributes=new WeakMap();
const sourceText='#profile-display-title,#profile-display-headline,#profile-avatar,.full-description,.criteria-items,.criteria-group h5,.job-card h3,.company-name,.detail-company strong,.sidebar-user strong,.avatar,.detail-title';
function translated(text,parent){
  const trimmed=text.trim();let output=t(trimmed);
  if(language==='ru'){
    output=output.replace(/^(Updated )?(\d+) days? ago$/,(_,updated,n)=>(updated?'Обновлено ':'')+n+' дн. назад');
    output=output.replace(/ · (\d+) days? ago$/,' · $1 дн. назад').replace(/^Published: /,'Опубликовано: ').replace(/^Updated: /,'Обновлено: ');
    output=output.replace(/^Last successful fetch: /,'Последняя загрузка: ').replace(/ roles · /,' вакансий · ').replace(/cached/g,'актуально').replace(/stale \(refresh pending\)/g,'ожидает обновления').replace(/unavailable/g,'недоступен');
    output=output.replace(/^Read (.+) at (.+)$/,'Читать $1 — $2').replace(/^Save /,'Сохранить ').replace(/^Unsave /,'Убрать из избранного ');
    if(trimmed.startsWith('Telegram signs your account identity.'))output='Telegram подтверждает твой аккаунт. Сохраняются ID, личный карьерный профиль, фильтры, избранное и история уведомлений. Телефон и резюме не собираются. Работодатели и источники не получают твой профиль или Telegram ID.';
    if(trimmed.startsWith('Company tier: '))output=trimmed.replace('Company tier: ','Уровень компании: ').replace('(curated).','(наша оценка).');
    if(trimmed.startsWith('Source: '))output=trimmed.replace('Source: ','Источник: ');
    if(trimmed.startsWith('is an approximate 1–100 entry-barrier score'))output='Приблизительная оценка по обязательным и предпочтительным требованиям, уровню, опыту и стеку. Не вероятность оффера. Срок подготовки зависит от стартового уровня и часов в неделю, а диплом и коммерческий опыт рассматриваются отдельно.';
    if(trimmed.startsWith('English tech jobs worldwide'))output='Англоязычные IT-вакансии по всему миру: разработка, AI, кибербезопасность, мобильные приложения, hardware, quant и стажировки. Карьерные ленты обновляются каждые 6 часов, Himalayas — раз в сутки.';
    if(/^(opportunity|opportunities|internships)( matching your search)?$/.test(trimmed)){
      const count=Number(parent?.querySelector?.('strong,b')?.textContent||0),form=new Intl.PluralRules('ru').select(count);
      const words=trimmed.startsWith('internships')?{one:'стажировка',few:'стажировки',many:'стажировок',other:'стажировки'}:{one:'вакансия',few:'вакансии',many:'вакансий',other:'вакансии'};
      output=words[form]+(trimmed.includes('matching your search')?' по твоему запросу':'');
    }
  }
  return text.match(/^\s*/)[0]+output+text.match(/\s*$/)[0];
}
let observer;
export function localize(scope=document.body){
  observer?.disconnect();
  const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);let node;
  while(node=walker.nextNode()){
    if(node.parentElement?.closest(sourceText)||!node.nodeValue.trim())continue;
    const old=originalText.get(node);const original=old&&old.localized===node.nodeValue?old.original:node.nodeValue;
    const value=translated(original,node.parentElement);originalText.set(node,{original,localized:value});if(value!==node.nodeValue)node.nodeValue=value;
  }
  for(const element of scope.querySelectorAll('[aria-label],[placeholder],[title]')){
    const values=originalAttributes.get(element)||{};
    for(const key of ['aria-label','placeholder','title'])if(element.hasAttribute(key)){const current=element.getAttribute(key),old=values[key],original=old&&old.localized===current?old.original:current,value=translated(original);values[key]={original,localized:value};if(value!==current)element.setAttribute(key,value);}
    originalAttributes.set(element,values);
  }
  document.documentElement.lang=language;
  observer?.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-label','placeholder','title']});
}
export function setLanguage(value){language=value==='en'?'en':'ru';try{localStorage.setItem('jobradar-language',language);}catch{}localize();}
observer=new MutationObserver(()=>localize());localize();

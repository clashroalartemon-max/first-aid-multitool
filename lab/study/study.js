/* V8 • merged neutral one-device exercise. All markup strings below are static lesson data. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const scenes={
 A:{name:'У входа в учебный корпус',time:'10:20',later:'10:28',
 text:'В 10:20 я был у входа Б в учебный корпус. На столе лежали две папки. Преподаватель сказал, что внутри есть список. Я не открывал папки. Время следующей группы мне неизвестно.',
 revision:'В 10:28 я снова посмотрел на стол. Теперь на нём осталась одна папка.',
 old:'На столе лежали две папки.',next:'На столе осталась одна папка.',
 facts:['Время наблюдения — 10:20','Наблюдатель находился у входа Б','На столе лежали две папки','О списке сообщил преподаватель','Наблюдатель не открывал папки','Время следующей группы неизвестно','Папки открывал сам наблюдатель','На столе было три папки','Следующая группа придёт в 11:00'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['Наблюдатель лично проверил содержимое папок.','no','«Я не открывал папки».'],['Преподаватель упомянул список.','yes','«Преподаватель сказал, что внутри есть список».'],['Папки были синего цвета.','na','В сообщении нет описания цвета.']]},
 B:{name:'В коридоре перед занятием',time:'12:00',later:'12:06',
 text:'У аудитории 17 стоят три стула. На одном лежит зелёный блокнот. Коллега сообщил, что владелец вернётся после перерыва. Я владельца не видел. Часы в коридоре остановились.',
 revision:'Через шесть минут я вернулся. Теперь у аудитории стоят четыре стула.',
 old:'У аудитории 17 стоят три стула.',next:'У аудитории 17 стоят четыре стула.',
 facts:['Указана аудитория 17','В коридоре три стула у аудитории','Зелёный блокнот лежит на стуле','О возвращении после перерыва сообщил коллега','Наблюдатель не видел владельца','Часы в коридоре остановились','Наблюдатель лично видел владельца','В коридоре четыре стула у аудитории','Блокнот лежит на подоконнике'],
 pairs:[[6,4],[7,1],[8,2]],
 claims:[['Известно имя владельца.','na','Имя в тексте отсутствует.'],['Часы в коридоре показывали точное время и шли.','no','«Часы в коридоре остановились».'],['О возвращении владельца рассказал коллега.','yes','«Коллега сообщил, что владелец вернётся после перерыва».']]}
};
Object.assign(scenes,{
 C:{name:'ДТП у торгового центра',time:'09:10',later:'09:14',
 text:'В 09:10 я подошёл к северным воротам торгового центра. У ворот стояли две машины. Охранник сказал, что вызвал бригаду. Самого звонка я не слышал. Время её прибытия мне неизвестно.',
 revision:'В 09:14 у северных ворот я насчитал три машины.',
 old:'У северных ворот две машины.',next:'У северных ворот три машины.',
 facts:['Время первого наблюдения — 09:10','Место — северные ворота торгового центра','У ворот две машины','О вызове бригады сообщил охранник','Наблюдатель не слышал звонка','Время прибытия бригады неизвестно','Наблюдатель слышал звонок','У ворот четыре машины','Наблюдателю известно точное время прибытия'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['Об обращении за помощью рассказал охранник.','yes','Охранник сказал, что вызвал бригаду.'],['Обе машины легковые.','na','В сообщении нет описания машин.'],['Наблюдатель слышал разговор по телефону.','no','«Самого звонка я не слышал».']]},
 D:{name:'Встреча на вокзале',time:'14:05',later:'14:08',
 text:'Я стою у выхода № 3 на вокзале. Над выходом синий знак. У стойки один дежурный. По громкой связи объявили о переносе встречи. Новое время я не расслышал. На табло переноса пока нет.',
 revision:'В 14:08 к стойке подошёл второй дежурный.',
 old:'У стойки один дежурный.',next:'У стойки два дежурных.',
 facts:['Место — выход № 3 на вокзале','Над выходом синий знак','У стойки один дежурный','О переносе встречи объявили по громкой связи','Новое время не расслышали','На табло ещё нет сведений о переносе','Новое время расслышали точно','У стойки трое дежурных','На табло уже появился перенос'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['На табло уже указано новое время встречи.','no','На табло переноса пока нет.'],['Знак подсвечен.','na','Указан цвет знака. Сведений о подсветке нет.'],['О переносе встречи объявили по громкой связи.','yes','Указан источник объявления.']]},
 E:{name:'Передача смены на стадионе',time:'17:20',later:'17:27',
 text:'В 17:20 я был у сектора Г. На скамье лежали три учебные сумки. Волонтёр сказал, что внутри есть карточки. Я сумки не открывал. Кто их принёс, мне неизвестно.',
 revision:'В 17:27 я вернулся к сектору Г. На скамье остались две сумки.',
 old:'На скамье три сумки.',next:'На скамье две сумки.',
 facts:['Время наблюдения — 17:20','Наблюдатель был у сектора Г','На скамье три учебные сумки','О карточках сообщил волонтёр','Сумки наблюдатель не открывал','Кто принёс сумки, неизвестно','Наблюдатель открывал сумки','На скамье четыре учебные сумки','Наблюдатель знает, кто принёс сумки'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['Сумки оставлены на скамье.','yes','«На скамье лежали три учебные сумки».'],['Наблюдатель открыл все сумки.','no','«Я сумки не открывал».'],['Волонтёр сам укладывал карточки.','na','Он рассказал о содержимом. Кто его укладывал, неизвестно.']]},
 F:{name:'Выездное занятие в парке',time:'11:15',later:'11:21',
 text:'У западного входа в парк стоит учебная палатка. Флажок рядом с ней жёлтый. На столе четыре планшета. Инструктор сообщил о смене площадки. Новое место он не назвал. Письменного объявления на столе нет.',
 revision:'В 11:21 на столе осталось три планшета.',
 old:'На столе четыре планшета.',next:'На столе три планшета.',
 facts:['Учебная палатка у западного входа в парк','Рядом жёлтый флажок','На столе четыре планшета','О смене площадки сообщил инструктор','Инструктор не назвал новое место','На столе нет письменного объявления','Инструктор указал новое место','На столе пять планшетов','На столе лежит письменное объявление'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['Участники уже пришли на новую площадку.','na','Сведений о перемещении участников нет.'],['Об изменении сообщил инструктор.','yes','Это прямо указано в записи.'],['На столе лежит объявление о переносе.','no','«Письменного объявления на столе нет».']]},
 G:{name:'Два сообщения у подъезда',time:'18:40',later:'18:45',
 text:'Я у второго подъезда. На двери номер 2. У подъезда двое очевидцев. Один из них рассказал о звонке в службу помощи. Второй только повторил его слова. Подтверждения от диспетчера у меня нет.',
 revision:'В 18:45 один очевидец ушёл, у подъезда остался один.',
 old:'У подъезда двое очевидцев.',next:'У подъезда один очевидец.',
 facts:['Место — второй подъезд','На двери номер 2','У подъезда двое очевидцев','О звонке рассказал один из очевидцев','Второй пересказал слова первого','Подтверждения от диспетчера нет','Второй дал независимое подтверждение звонка','У подъезда трое очевидцев','Диспетчер лично подтвердил звонок наблюдателю'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['Поступили два независимых подтверждения.','no','Второй очевидец лишь повторил слова первого.'],['На двери указана двойка.','yes','«На двери номер 2».'],['Очевидцы знакомы друг с другом.','na','Про их знакомство сведений нет.']]},
 H:{name:'Ориентиры на набережной',time:'16:30',later:'16:34',
 text:'Я у лестницы на набережной. Над ней табличка «Причал 5». У лестницы два велосипеда. Напарник сообщил о встрече у моста. Какой именно мост, он не уточнил. Я не видел место встречи.',
 revision:'В 16:34 я насчитал у лестницы четыре велосипеда.',
 old:'У лестницы два велосипеда.',next:'У лестницы четыре велосипеда.',
 facts:['Наблюдатель у лестницы на набережной','Табличка «Причал 5»','У лестницы два велосипеда','О встрече у моста сообщил напарник','Напарник не уточнил, какой мост','Наблюдатель не видел место встречи','Напарник назвал конкретный мост','У лестницы один велосипед','Место встречи наблюдатель видел лично'],
 pairs:[[6,4],[7,2],[8,5]],
 claims:[['Лестница металлическая.','na','Материал лестницы не указан.'],['Напарник назвал мост по имени.','no','«Какой именно мост, он не уточнил».'],['Указатель содержит номер причала.','yes','На табличке написано «Причал 5».']]}
});
const packs=[
 ['AB','Учебный корпус','Аудитория и вход в корпус'],
 ['CD','Ориентиры и время','ДТП у торгового центра и вокзал'],
 ['EF','Смена обстановки','Стадион и выездное занятие'],
 ['GH','Проверка источника','Подъезд и набережная']
];
const forward=['A','D','E','H'];
const allowedOrders=packs.flatMap(([p])=>[p,p[1]+p[0]]);
const courseName=order=>packs.find(([p])=>p.includes(order[0]))[1];
const revisionChoices=s=>forward.includes(s)?[scenes[s].old,scenes[s].next]:[scenes[s].next,scenes[s].old];
const issueLabels=['Пропуски','Добавленные сведения','Противоречия','Проверка источника','Обновление записи'];
const prompts=[
 'До передачи назовите место, число и источник. Второй участник после пересказа уточняет одну пропущенную деталь.',
 'Попросите получателя повторить только услышанное. При разборе найдите точные слова для каждого спорного утверждения.',
 'Сопоставьте утверждения об одном объекте в один и тот же момент. Выделите пару, которая не может быть верна одновременно.',
 'Перед каждым фактом укажите, кто и как его узнал. Разберите, чем отсутствие сведений отличается от опровержения.',
 'Сопоставьте две отметки времени. Сформулируйте отдельно, что было и что изменилось к моменту второй записи.'
];

const options={yes:'Подтверждается',no:'Противоречит',na:'Сведений нет'};
const gloss='<details id="helper"><summary>Справочник по источникам</summary><div class="pair"><div class="card"><h3>Наблюдение</h3>Что человек сам увидел или услышал. Например, на двери есть табличка.</div><div class="card"><h3>Сообщение</h3>Что передал другой человек. Например, коллега сказал, что занятие перенесли.</div></div><p class="hint">Если утверждение расходится с явным фактом, это противоречие. Если нужного факта нет, выберите «Сведений нет». Закройте справочник, чтобы вернуться к тем же ответам.</p></details>';
let order,mode,hand,round,results,active,usedHelp;
const key=()=>order[round],scene=()=>scenes[key()];
const btn=(id,text,main=true)=>'<button type="button" id="'+id+'" class="'+(main?'primary':'')+'">'+text+'</button>';
const actions=x=>'<div class="bar '+hand+'">'+x+'</div>';
function draw(stage,title,body){
 window.StudyAccess?.setLanguageHook?.(null);resetNavigation();$('steps').hidden=false;$('steps').max=10;
 $('steps').value=stage===10?10:round*5+stage;
 $('eyebrow').textContent=stage===0?'15 минут · V6':stage===10?'Итоги · V6':'Раунд '+(round+1)+' / 2 · История '+key();
 $('restart').hidden=!stage;
 $('page').innerHTML='<h1 tabindex="-1">'+title+'</h1>'+body;
 window.StudyAccess?.refresh?.();$('page').firstElementChild.focus({preventScroll:true});window.scrollTo(0,0);
}
// Each row is a fictional dispatch training note. The answer and its evidence are
// independent selections. Only the labels, never user text, enter the page.
const skills=['Полнота сообщения','Точность деталей','Противоречия','Источник сведений','Время и изменения'];
const tasks=[
 'Какую деталь нужно вернуть в пересказ?',
 'Какая деталь добавлена без подтверждения?',
 'Какая фраза противоречит записи?',
 'Откуда известно выделенное сведение?',
 'Что известно по последней записи?'
];
const tips=[
 'Сопоставьте место, число и ориентир с пересказом. Восстановите только пропущенное.',
 'Правдоподобная деталь могла не прозвучать. Найдите границу между известным и домыслом.',
 'Сравнивайте один и тот же объект в один момент. Отсутствие сведений само по себе не опровергает фразу.',
 'Сохраните цепочку передачи. Слова собеседника и личное наблюдение имеют разные источники.',
 'Проверьте время каждой записи. Новое наблюдение не отменяет того, что было раньше.'
];
// topic, three pieces of evidence, pivot, task context, target and two alternatives
const lessons=[
[
 ['Двор школы',['Нужен вход во двор.','Над калиткой цифра 4.','Рядом стоит фургон.'],1,'Передали «Вход во двор, рядом фургон».','Номер калитки','Тип транспорта','Куда войти'],
 ['Сбор на перроне',['Встреча в 12:15.','Место встречи — платформа 2.','Ориентир — табло.'],0,'Передали «Платформа 2 у табло».','Время встречи','Номер платформы','Ориентир на платформе'],
 ['Учебная сумка',['Сумка у скамьи.','На ней бирка К9.','Внутри два пакета.'],2,'Передали «Сумка К9 лежит у скамьи».','Число пакетов','Место сумки','Надпись на бирке'],
 ['Мост',['Группа у лестницы.','Лестница на левом берегу.','На месте три человека.'],1,'Передали «У лестницы три человека».','Сторона реки','Число людей','Место у лестницы'],
 ['Городской парк',['Пост у фонтана.','Дежурный в белом жилете.','На посту есть рация.'],0,'Передали «На посту рация, дежурный в белом жилете».','Ориентир для поиска поста','Цвет жилета','Наличие рации'],
 ['Номер аудитории',['Учебный корпус В.','Нужен второй этаж.','Занятие в зале 205.'],2,'Передали «Корпус В, второй этаж».','Номер зала','Обозначение корпуса','Этаж']
],[
 ['Дорожный ориентир',['Вижу автомобиль.','Он у столба 12.','Рядом остановка.'],0,'В пересказе появилась более точная характеристика.','Автомобиль серый','Столб под номером 12','Поблизости остановка'],
 ['Пункт встречи',['На месте двое.','Один держит сумку.','Они стоят под навесом.'],1,'Сверьте описание сумки.','Сумка с аптечкой','Сумка у одного из двоих','Люди под навесом'],
 ['Учебный вызов',['Сообщение поступило в 08:40.','Встречают у ворот.','В журнале отмечен звонок.'],2,'Сверьте данные о звонке.','Звонил охранник','В журнал внесли звонок','Место встречи у ворот'],
 ['Галерея',['В галерее стоит группа.','У окна одна коляска.','Окно выходит во двор.'],1,'Сверьте сведения о коляске.','В коляске ребёнок','Коляска у окна','Из окна виден двор'],
 ['Указатель',['На стене стрелка.','Справа зал ожидания.','Рядом установлен телефон.'],0,'Сверьте сведения об указателе.','Стрелка направлена вправо','Стрелка на стене','Зал ожидания справа'],
 ['Дежурство',['Сейчас 19:00.','На посту горит свет.','У входа стоит автобус.'],2,'Сверьте описание транспорта.','Автобус прибыл в 19:00','Автобус у входа','На посту светло']
],[
 ['Один вход',['В 09:00 дверь Б закрыта.','Дверь А открыта.','Рядом два окна.'],0,'Все фразы относятся к 09:00.','Дверь Б открыта','Дверь А открыта','Стены белые'],
 ['Количество сумок',['В 15:10 у стойки лежит папка.','Сумок ровно две.','Стойка у окна.'],1,'Оцените один и тот же момент.','У стойки одна сумка','Папка возле сумок','Сумки одного цвета'],
 ['Цвет маяка',['На макете есть маяк.','В 11:00 слышен сигнал.','В этот момент маяк светится только синим.'],2,'Речь об одном маяке в 11:00.','Маяк светится красным','Слышен сигнал','Сигнал громкий'],
 ['Надпись',['На ящике одна надпись.','На ней только цифры 36.','Ящик стоит на стуле.'],1,'Сравните обозначения одного ящика.','На ящике написано 63','Ящик на стуле','Ящик деревянный'],
 ['Проход',['В 17:20 восточный проход пуст.','В западном стоят двое.','Слышен голос.'],0,'Речь идёт о 17:20.','В восточном проходе человек','В западном проходе двое','Голос мужской'],
 ['Остановка',['В 13:15 у знака стоит автобус.','Дождя нет.','Внутри автобуса никого.'],2,'Речь об этом автобусе в 13:15.','В салоне есть пассажир','На улице сухая погода без дождя','У знака есть скамейка']
],[
 ['Пешеходный переход',['Вижу переход.','Прохожий сказал, что у перехода ждут двое.','По рации назвали номер дома.'],1,'«У перехода ждут двое».','Со слов прохожего','Из личного наблюдения','Из радиосообщения'],
 ['Запись на доске',['На доске я прочитал «Сбор отменён».','Напарник упомянул смену зала.','В чате указано время.'],0,'«Сбор отменён».','Из прочитанной надписи','Со слов напарника','Из сообщения в чате'],
 ['Площадь',['Сам вижу фонтан.','Дежурный сообщил о перекрытии.','В громкоговорителе объявили перенос встречи.'],2,'«Встречу перенесли».','Из объявления','От дежурного','По виду площади'],
 ['Вахта',['Мне видна только вахта.','Охранник пересказал слова курьера о посылке.','На экране номер смены.'],1,'«Посылка упомянута курьером».','Из пересказа охранника','Напрямую от курьера','Из надписи на экране'],
 ['Карта маршрута',['На схеме отмечен второй вход.','Преподаватель назвал время.','Я вижу табличку с номером дома.'],0,'«На объекте есть второй вход».','Из схемы','От преподавателя','Из таблички на доме'],
 ['Учебная станция',['Ведущий назвал номер группы.','На стенде есть расписание.','Я сам пересчитал четыре комплекта.'],2,'«Комплектов четыре».','Из личного подсчёта','Из расписания','От ведущего']
],[
 ['Место встречи',['10:18 — группа у арки.','10:24 — группа у моста.','10:20 — группа у киоска.'],1,'Где группа на момент последней отметки?','У моста','У киоска','У арки'],
 ['Комплекты',['12:09 — на столе два комплекта.','12:00 — четыре комплекта.','12:05 — три комплекта.'],0,'Сколько комплектов на столе?','Два','Три','Четыре'],
 ['Поиск входа',['08:15 — встречают у ворот.','08:02 — встречают у арки.','08:17 — встречают у шлагбаума.'],2,'Куда перенесена встреча?','К шлагбауму','К воротам','К арке'],
 ['Статус занятия',['16:10 — ожидают инструктора.','16:14 — занятие началось.','16:12 — идёт перекличка.'],1,'Какой статус передать?','Занятие началось','Идёт перекличка','Ждут инструктора'],
 ['Ориентир экипажа',['18:50 — экипаж у склада.','18:48 — экипаж на площади.','18:42 — экипаж у метро.'],0,'Где экипаж в последней отметке?','У склада','На площади','У метро'],
 ['Номер зала',['14:10 — назначен зал 8.','14:04 — назначен зал 3.','14:11 — назначен зал 5.'],2,'В каком зале запланирован сбор?','В зале 5','В зале 8','В зале 3']
]];

const reasons=[
 ['В пересказе сохранились двор и фургон. Только цифра 4 позволяет отличить нужную калитку от остальных.',
 'Табло и платформа помогают найти место. Без отметки 12:15 неизвестно, когда состоится встреча.',
 'К9 обозначает саму сумку. Сколько пакетов лежит внутри, из этой маркировки вывести нельзя.',
 'Число людей и лестница названы. Без указания берега остаётся неясно, о какой стороне моста идёт речь.',
 'Описание жилета помогает узнать человека. Для поиска самого поста нужна привязка к фонтану.',
 'Корпус и этаж сужают поиск, но только номер 205 указывает конкретный зал.'],
 ['В записи указан вид транспорта. Сведения о цвете отсутствуют.',
 'Известно, что человек держит сумку. О её содержимом он ничего не сообщил.',
 'Журнал подтверждает сам факт звонка. В записи нет имени или должности звонившего.',
 'Мы знаем, где стоит коляска. Кто в ней находится, из сообщения установить нельзя.',
 'Справа расположен зал. Направление стрелки на стене отдельно не описано.',
 'Время наблюдения автобуса известно. Он мог приехать задолго до 19:00.'],
 ['Двери А и Б различаются по обозначению. В одно и то же время одна и та же дверь Б не могла быть и открыта, и закрыта.',
 'Слово «ровно» исключает вариант с одной сумкой. Цвет сумок в записи не упоминается.',
 'Слово «только» исключает красный свет в указанную минуту. Громкость сигнала не уточняется.',
 'Порядок цифр важен. Единственная надпись содержит 36, поэтому перестановка цифр меняет смысл.',
 'Западный и восточный проходы разные. Двое в западном проходе совместимы с пустым восточным.',
 'В записи прямо указано, что салон пуст. Даже один пассажир противоречил бы этому описанию.'],
 ['Наблюдатель видел переход. Сведения о количестве людей он получил от прохожего.',
 'Время, смена зала и отмена сбора поступили из трёх источников. Об отмене сказано в надписи.',
 'Голос дежурного сообщил о перекрытии. Перенос встречи объявили через громкоговоритель.',
 'Курьер назван первым источником, но передал сведения наблюдателю охранник. Сохраните оба звена.',
 'Указание на вход есть на схеме. Табличка подтверждает только номер дома.',
 'Количество комплектов установил сам наблюдатель. Ведущий сообщил другое число — номер группы.'],
 ['Самая поздняя отметка — 10:24. Она находится в середине списка и относится к мосту.',
 'После 12:05 есть ещё одна запись в 12:09. На столе к этому моменту осталось два комплекта.',
 'Запись в 08:17 появилась позже записи в 08:15. Ворота были предыдущим местом встречи.',
 'Перекличка отмечена в 16:12. Через две минуты в журнал внесено начало занятия.',
 'Время уменьшается сверху вниз. Нужна верхняя запись в 18:50.',
 'В 14:11 назначили зал 5. Больший номер зала не означает более позднюю запись.']
];

const levels=['Сомневаюсь','Скорее уверен','Уверен'];
const themes=['Все пять навыков',...skills];
const variants=['А','Б','В'];
function routeCode(v,f){return '7'+(v+1)+f}
function codeTitle(c){return 'Вариант '+variants[c[1]-1]+' · '+themes[+c[2]]}
function route(doc){
 const focus=Number(doc.code[2])-1;
 const start=focus<0?0:focus;
 const variant=Number(doc.code[1])-1;
 const sequence=skills.map((_,i)=>(i+start)%5);
 const log=[];
 const seed=parseInt(doc.id.slice(-4),16);
 function item(k,extra){
  const pos=variant+3*Number(extra);
  const [name,source,pivot,note,...options]=lessons[k][pos];
  const shift=(seed+k*7+pos*5+Number(extra))%3;
  const answers=options.slice(shift).concat(options.slice(0,shift));
  return {k,extra,name,source,note,why:reasons[k][pos],answers,correct:(3-shift)%3,pivot,label:'S'+(k+1)+'-'+(pos+1)};
 }
 function grade(card,r){
  const [a,e,c]=r,answer=card.correct===a,proof=card.pivot===e,ok=answer&&proof;
  return {...card,a,e,c,answer,proof,ok,priority:ok?(c===0?2:card.k===focus?1:0):3+c};
 }
 const primary=sequence.map(k=>item(k,false));
 doc.steps.slice(0,5).forEach((r,i)=>log.push(grade(primary[i],r)));
 let review=[];
 if(log.length===5){
  const flagged=log.filter(r=>r.priority).sort((a,b)=>b.priority-a.priority);
  review=(flagged.length?flagged:[log[seed%5]]).map(r=>item(r.k,true));
  doc.steps.slice(5).forEach((r,i)=>{if(!review[i])throw Error('overflow');log.push(grade(review[i],r))});
 }
 const queue=[...primary,...review];
 return {log,next:queue[log.length],total:queue.length,review};
}
function readPlan(raw,complete){
 const d=JSON.parse(raw);
 if(!d||d.schema!=='police-study-7.1'||typeof d.id!=='string'||!(/^[a-f0-9]{24}$/).test(d.id)||typeof d.code!=='string'||!/^7[1-3][0-5]$/.test(d.code)||
 !Array.isArray(d.steps)||d.steps.length<1||d.steps.length>10||!d.steps.every(r=>Array.isArray(r)&&r.length===3&&r.every(n=>[0,1,2].includes(n))))throw Error('shape');
 const doc={schema:d.schema,code:d.code,id:d.id,steps:d.steps};
 if(JSON.stringify(doc,null,2)!==raw.replace(/\r\n/g,'\n')||Boolean(route(doc).next)===complete)throw Error('state');
 return doc;
}
async function readFileStrict(f){
 if(!Number.isSafeInteger(f.size)||f.size<=0||f.size>4096)throw Error('size');
 const b=new Uint8Array(await f.arrayBuffer());
 if(b.length!==f.size||b.length>4096||b[0]===239&&b[1]===187&&b[2]===191)throw Error('size');
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
}
function tally(docs){
 const groups=skills.map((name,k)=>({k,name,n:0,correct:0,proof:0,both:0,high:0,retested:0,again:0,wrongThenRight:0,wrongRetested:0}));
 for(const doc of docs){
  const {log}=route(doc);
  for(const r of log){
   const g=groups[r.k];
   if(r.extra){
    g.retested++;g.again+=+r.ok;
    if(!log.find(x=>x.k===r.k).ok){g.wrongRetested++;g.wrongThenRight+=+r.ok}
   }else{
    g.n++;g.correct+=+r.answer;g.proof+=+r.proof;g.both+=+r.ok;g.high+=+(r.c===2&&!r.ok);
   }
  }
 }
 return groups;
}
function target(groups){
 const issue=groups.filter(g=>g.n>g.both).sort((a,b)=>b.high-a.high||a.both-b.both)[0];
 return issue?issue.k+1:0;
}

let nav=0,helperObserver=null,stopHelp=null,disposeView=null;
const pendingDownloads=new Set();
function revokeDownloads(){for(const url of pendingDownloads)URL.revokeObjectURL(url);pendingDownloads.clear()}
function releaseHelper(){if(helperObserver)helperObserver.disconnect();helperObserver=null;if(stopHelp)stopHelp();stopHelp=null}
function releaseView(){if(disposeView){const dispose=disposeView;disposeView=null;dispose()}}
function resetNavigation(){nav++;releaseHelper();releaseView()}

const opts=xs=>xs.map((x,i)=>`<option value="${i}">${x}</option>`).join('');
function panel(title,html,tag='Практикум · V7',at=0,max=1){
 window.StudyAccess?.allowLanguages?.();
 draw(0,title,html);
 $('eyebrow').textContent=tag;
 $('steps').hidden=!at;
 $('steps').max=max;$('steps').value=at;window.StudyAccess?.refresh?.();
}
function control(code='710'){
 return `<div class="card assign"><div class="pair"><label>Вариант<select id="variant">${opts(variants)}</select></label><label>Особое внимание<select id="focus">${opts(themes)}</select></label></div>
 <div class="ticket"><div><b>Код задания</b><div class="small">Три цифры для группы</div></div><strong id="ticket" aria-live="polite">${code}</strong></div>
 <p class="small">В каждом варианте проверяются пять навыков. Выбранный навык идёт первым и повторяется на другом сюжете.</p></div>`;
}
function bindControl(code){
 const change=()=>{$('ticket').textContent=routeCode(+$('variant').value,+$('focus').value)};
 $('variant').value=String(+code[1]-1);$('focus').value=code[2];
 $('variant').onchange=$('focus').onchange=change;change();
}
function launch(code='710',teacher=false){
 window.StudyAccess?.allowLanguages?.();
 panel(teacher?'Назначить тренировку':'Проверка доклада',`<p>${teacher?'Выберите вариант и назовите группе код. Участники вводят его на своих устройствах. Код не содержит ответов.':'Пять коротких сообщений и от одного до пяти заданий на повторение. Оцените уверенность, выберите ответ и укажите основание.'}</p>
 ${teacher?'':`<div class="quick"><label for="code">Код от преподавателя</label><div><input id="code" inputmode="numeric" autocomplete="off" placeholder="710" maxlength="3">${btn('apply-code','Применить',false)}</div><p role="status" id="code-status"></p></div>`}
 ${control(code)}
 ${actions(btn('run',teacher?'Открыть вариант':'Начать тренировку →')+btn('go-desk',teacher?'Результаты группы':'Преподавателю',false))}
 ${teacher?'':`<details><summary>Продолжить из файла</summary><p>Загрузите файл V7-pause с последним сохранённым ответом. Файл результата принимается отдельно в кабинете преподавателя.</p><input type="file" id="resume" aria-label="Загрузить сохранённую тренировку" accept=".json">${btn('cancel-resume','Отменить загрузку',false)}<p id="resume-status" role="status" aria-live="polite"></p></details>`}
 <div class="bar">${btn('old','Сверка сообщения',false)}${btn('oldgroup','Сводки по историям',false)}</div><p class="small">Только учебные примеры. Работа на этом устройстве без сети. Сохраните нужный файл перед закрытием.</p>`);
 bindControl(code);
 $('old').onclick=()=>home();$('oldgroup').onclick=collector;
 $('go-desk').onclick=()=>teacher?desk():launch($('ticket').textContent,true);
 $('run').onclick=()=>{
  if(!teacher&&$('code').value&&$('code').value!==$('ticket').textContent){$('code-status').textContent='Сначала примените код или очистите поле.';$('code').focus();return}
  let id;try{id=makeReceipt()}catch{const status=$('code-status')||$('ticket');if(status.id==='ticket'){status.insertAdjacentHTML('afterend','<p role="alert">На устройстве недоступен генератор случайных чисел. Тренировка по коду недоступна.</p>')}else status.textContent='На устройстве недоступен генератор случайных чисел. Тренировка по коду недоступна.';return}
  drill({schema:'police-study-7.1',code:$('ticket').textContent,id,steps:[]});
 };
 if(teacher)return;
 // A late backup read must never replace a deliberately newer assignment.
 let resumeReading=false;
 const cancelResume=(announce=false)=>{
  if(resumeReading){resumeReading=false;++nav;announce=true}
  if(announce)$('resume-status').textContent='Восстановление отменено. Выбранные настройки сохранены.';
 };
 for(const id of ['variant','focus'])$(id).addEventListener('change',()=>cancelResume());
 $('code').addEventListener('input',()=>cancelResume());
 $('resume').addEventListener('cancel',()=>cancelResume());
 $('cancel-resume').onclick=()=>{cancelResume(true);$('resume').value='';$('resume').focus()};
 $('apply-code').onclick=()=>{
  cancelResume();
  const v=$('code').value.trim();
  if(!/^7[1-3][0-5]$/.test(v)){$('code-status').textContent='Проверьте код. Первая цифра 7, вторая от 1 до 3, третья от 0 до 5.';return}
  bindControl(v);$('code-status').textContent=codeTitle(v);$('code').value='';
 };
 $('resume').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f){cancelResume();return}
  const ticket=++nav;resumeReading=true;$('resume-status').textContent='Чтение файла сохранённой тренировки…';
  try{const doc=readPlan(await readFileStrict(f),false);if(ticket===nav&&$('resume')===e.target){resumeReading=false;drill(doc)}}
  catch{if(ticket===nav&&$('resume')===e.target){resumeReading=false;$('resume-status').textContent='Нужен исходный файл незавершённой тренировки V7.'}}
 };
}
function saveDoc(d,kind){
 downloadFile(`V7-${kind}-${d.code}-${d.id.slice(0,8)}.json`,'application/json',JSON.stringify(d,null,2))
}
function question(id,title,items){
 return `<fieldset class="choices"><legend>${title}</legend>${items.map((s,i)=>`<label class="option"><input type="radio" name="${id}" value="${i}"><span>${s}</span></label>`).join('')}</fieldset>`;
}
function drill(d){
 window.StudyAccess?.allowLanguages?.();
 const {next:r,total,log}=route(d);
 if(!r)return report7(d);
 const n=log.length;
 const previous=log.find(x=>x.k===r.k);
 const rationale=previous?(!previous.ok?'В первом задании была ошибка.':previous.c===0?'В прошлый раз вы сомневались.':d.code[2]==r.k+1?'Этот навык назначен для повторения.':'Проверка на новом сюжете.'):'';
 panel(r.name,`<div class="k">${skills[r.k]} · ${r.label}</div>${r.extra?`<p>${rationale}</p>`:''}
 <div class="hero record"><div class="k">Исходная запись</div>${r.source.map((s,i)=>`<div><b>${i+1}</b><span>${s}</span></div>`).join('')}</div>
 <p class="prompt">${r.note}</p>
 <div class="selftest"><b>${tasks[r.k]}</b><p>Сформулируйте ответ про себя, затем оцените уверенность. Откроются варианты.</p></div>
 ${question('level','Насколько вы уверены?',levels)}
 <div id="variants7" hidden>
 ${question('choice','Выберите ответ',r.answers)}
 ${question('proof7','На какой строке основан ваш выбор?',r.source.map((s,i)=>`${i+1}. ${s}`))}
 </div>
 <p id="invalid" role="alert"></p>${actions(btn('check7','Проверить ответ')+(n?btn('pause','Сохранить пройденное',false):'')+btn('exit7','Выйти',false))}
 <p class="small">Файл паузы хранит только проверенные ответы.</p>`,
 `${r.extra?'Повторение':'Первый круг'} · ${r.extra?n-4:n+1} из ${r.extra?total-5:5}`,r.extra?n-4:n+1,r.extra?total-5:5);
 $('check7').disabled=true;
 for(const el of document.querySelectorAll('input[name=level]'))el.onchange=()=>{
  $('variants7').hidden=false;$('check7').disabled=false;
  for(const other of document.querySelectorAll('input[name=level]'))other.disabled=!other.checked;
  $('variants7').scrollIntoView({block:'nearest'});window.StudyAccess?.refresh?.();
 };
 if(n)$('pause').onclick=()=>saveDoc(d,'pause');
 $('exit7').onclick=()=>{if(confirm('Завершить тренировку? Несохранённые ответы будут удалены.'))launch(d.code)};
 $('check7').onclick=()=>{
  const row=[];
  for(const name of ['choice','proof7','level']){
   const group=document.querySelectorAll('input[name="'+name+'"]');
   const pos=[...group].findIndex(x=>x.checked);
   if(pos<0){$('invalid').textContent='Заполните все три поля — ответ, основание и уверенность.';group[0].focus();return}
   row.push(pos);
  }
  d.steps.push(row);feedback7(d);
 };
}
function feedback7(d){
 const {log,next,total}=route(d),r=log[log.length-1];
 panel(r.ok?'Ответ обоснован':r.answer?'Сверьте основание':r.proof?'Основание верно, проверьте вывод':'Разберём ответ',`
 <p class="k">${r.name} · ${r.label}</p>
 <div class="${r.ok?'hint':'note'}"><b>${levels[r.c]}</b> · ${r.ok?'Оба выбора верны':r.c===2?'Ошибка при высокой уверенности':'Есть расхождение'}</div>
 <div class="card"><h2>${tasks[r.k]}</h2><p>${r.note}</p>
 <p>Ваш выбор — ${r.answers[r.a]}. Строка ${r.e+1}.</p>
 <p><b>Верный ответ — ${r.answers[r.correct]}.</b></p>
 <p>Основание — строка ${r.pivot+1}. ${r.source[r.pivot]}</p>
 <p>${r.why}</p><p class="small">${tips[r.k]}</p></div>
 ${next&&log.length===5?`<p>Второй круг · заданий — ${total-5}. Сначала разберём ошибки с высокой уверенностью, затем остальные ошибки и сомнения.</p>`:''}
 ${actions(btn('continue7',next?log.length===5?'Перейти к повторению':'Следующее задание →':'Посмотреть итог')+(next?btn('pause','Сохранить пройденное',false):''))}`,
 `${skills[r.k]} · ${d.code}`,log.length,total);
 $('continue7').onclick=()=>drill(d);
 if(next)$('pause').onclick=()=>saveDoc(d,'pause');
}
function report7(d){
 const {log}=route(d),first=log.slice(0,5),second=log.slice(5);
 const correct=rows=>rows.filter(r=>r.ok).length;
 const hardest=[...log].sort((a,b)=>b.priority-a.priority).filter(x=>!x.ok);
 const link=routeCode(+d.code[1]%3,target(tally([d])));
 const list=hardest.map(r=>`<div class="card"><p class="k">${r.label} · ${r.extra?'Повторение':'Первый круг'} · ${levels[r.c]}</p><h3>${r.name}</h3><p>${tasks[r.k]}</p><p>${r.note}</p><p>Выбрано — ${r.answers[r.a]} (строка ${r.e+1}).</p><p>Верно — ${r.answers[r.correct]} (строка ${r.pivot+1}). ${r.source[r.pivot]}</p><p>${r.why}</p><p class="small">${tips[r.k]}</p></div>`).join('');
 panel('Итог тренировки',`<p>${codeTitle(d.code)} · код ${d.code}</p>
 <div class="pair"><div class="card"><p class="k">Первый круг</p><b class="big">${correct(first)} из 5</b></div><div class="card"><p class="k">Новые сюжеты</p><b class="big">${correct(second)} из ${second.length}</b></div></div>
 <p class="small">В зачёт идёт ответ вместе с верным основанием. Наборы различаются, сравнивать доли как прирост знаний нельзя.</p>
 ${actions(btn('result7','Скачать результат JSON')+btn('print7','Печать',false))}
 <h2 class="section7">Разбор ошибок</h2>${list||'<p class="hint">Все ответы подтверждены нужными строками.</p>'}
 <div class="card screen"><h2>Следующий вариант · ${link}</h2><p>${codeTitle(link)}</p><p class="small">Перед выходом сохраните результат для ведущего.</p>${actions(btn('again7','К настройкам')+btn('desk7','В кабинет',false))}</div>`,'V7 · Завершено',1,1);
 $('result7').onclick=()=>saveDoc(d,'result');$('print7').onclick=()=>window.print();
 $('again7').onclick=()=>launch(link);$('desk7').onclick=desk;
}
function desk(){
 window.StudyAccess?.allowLanguages?.();
 panel('Результаты группы',`<p>Загрузите до 50 файлов V7-result. Один файл содержит одну завершённую тренировку. Файлы паузы и истории прошлых версий сюда не входят.</p>
 <div class="card screen"><label>Результаты JSON<input id="import7" type="file" accept=".json" multiple></label><p role="status" id="status7"></p><div class="actions">${btn('cancel-import7','Отменить чтение файлов',false)}</div>
 <label>Код задания<select id="filter7"><option value="">Все коды</option></select></label></div>
 <div id="board" aria-live="polite"></div>
 ${actions(btn('csv7','Скачать CSV')+btn('paper7','Печать',false)+btn('close7','Закрыть и очистить',false))}
 <p class="small">Данные обрабатываются на этом устройстве. После выхода подборка очищается. Файлы не подтверждают личность и не подходят для выставления оценок.</p><p class="small">Заголовки CSV сохраняются на русском для совместимости.</p><p class="hint">Точные малые ячейки и повторные выгрузки — внутренний материал, а не анонимная публикация. Не публикуйте эти данные открыто и не сравнивайте людей.</p>`,'V7 · Преподаватель');
 let docs=new Map(),blocked=new Set(),csv='',activeBatch=null;
 disposeView=()=>{docs.clear();blocked.clear();activeBatch?.pending.clear();activeBatch?.quarantine.clear();activeBatch=null};
 const lock=on=>{$('paper7').disabled=$('csv7').disabled=on};
 function update7(){
  const code=$('filter7').value;
  const subset=[...docs.values()].filter(d=>!code||d.code===code);
  lock(!subset.length||Boolean(activeBatch));$('cancel-import7').disabled=!activeBatch;csv='';$('board').replaceChildren();
  if(!subset.length)return;
  const groups=tally(subset);
  const used=new Set([...docs.values()].map(d=>Number(d.code[1])-1));
  const fresh=[0,1,2].find(i=>!used.has(i));
  const next=routeCode(fresh??(code?+code[1]%3:0),target(groups));
  const cells=g=>[g.name,g.n,g.correct,g.proof,g.both,g.high,g.retested,g.again,g.wrongRetested,g.wrongThenRight,g.correct-g.both,g.proof-g.both,g.n-g.proof-g.correct+g.both];
  const table=[['Код','Навык','Работ','Ответ верен','Основание верно','Верно вместе','Уверенных ошибок','Повторений','Верно при повторении','После ошибки','Верно после ошибки','Только ответ','Только основание','Оба неверны']];
  for(const key of [...new Set(subset.map(d=>d.code))].sort()){
   for(const g of tally(subset.filter(d=>d.code===key)))table.push([key,...cells(g)]);
  }
  csv=table.map(r=>r.join(';')).join('\r\n')+'\r\n';
  $('board').innerHTML=`<p class="k">Принято работ в выборке — ${subset.length} · ${code||'Все коды'}</p>
  <div class="hero"><p class="k">Следующее занятие · ${next}</p><h2>${codeTitle(next)}</h2>
  <p>${target(groups)?'Приоритет получили ошибки с высокой уверенностью, затем общая частота ошибок.':'В первом круге все ответы обоснованы.'}</p>
  <p>${fresh===undefined?'Все варианты уже встречались. Это повторение.':'Этого варианта нет в загруженных работах.'}</p>${btn('assign7','Назначить вариант',false)}</div>
  <h2 class="section7">Первый круг и повторение</h2><p>Каждый навык встречается один раз в первом круге. Повторение зависит от ответов и кода. Считаются работы, не уникальные участники.</p>
  ${groups.map(g=>`<div class="card"><h3>${g.name}</h3>
   <div class="measure"><span>Ответ с основанием</span><b>${g.both} из ${g.n}</b><progress value="${g.both}" max="${g.n}" aria-label="${g.name}"></progress></div>
   <div class="outcomes"><div><b>${g.both}</b>Оба выбора верны</div><div><b>${g.correct-g.both}</b>Только ответ</div><div><b>${g.proof-g.both}</b>Только основание</div><div><b>${g.n-g.correct-g.proof+g.both}</b>Оба неверны</div></div>
   <p>Ошибок с высокой уверенностью — ${g.high}.</p>
   <p>${g.retested?'Верно при повторении — '+g.again+' из '+g.retested+'.':'Повторений не было.'} ${g.wrongRetested?'После ошибки справились с новым сюжетом — '+g.wrongThenRight+' из '+g.wrongRetested+'.':''}</p>
   ${g.n===g.both?'':`<div class="hint">${tips[g.k]}</div>`}</div>`).join('')}`;
  $('assign7').onclick=()=>{if(confirm('Открыть настройки задания? Подборка будет очищена. Сначала сохраните CSV, если он нужен.'))launch(next,true)};
 }
 $('filter7').onchange=update7;
 $('cancel-import7').onclick=()=>{if(!activeBatch)return;++nav;activeBatch.pending.clear();activeBatch.quarantine.clear();activeBatch=null;$('import7').disabled=false;update7();$('status7').textContent='Чтение файлов отменено. Предыдущая подборка и условия сохранены.';$('import7').focus()};
 $('import7').onchange=async e=>{
  const focused=document.activeElement===e.target,files=Array.from(e.target.files);e.target.value='';
  if(!files.length)return;
  if(activeBatch){activeBatch.pending.clear();activeBatch.quarantine.clear();activeBatch=null;nav++}
  if(files.length>50){e.target.disabled=false;update7();$('status7').textContent='Выберите до 50 файлов. Подборка не изменилась.';return}
  const tick=++nav,pending=new Map(docs),quarantine=new Set(blocked);activeBatch={pending,quarantine};lock(true);$('status7').textContent='Проверяем файлы… Предыдущий итог сохранён до завершения.';
  let repeats=0,invalid=0,conflicts=0,overflow=0;
  e.target.disabled=true;$('cancel-import7').disabled=false;if(focused)$('cancel-import7').focus();
  for(const f of files){
   if(tick!==nav)return;
   try{
    const d=readPlan(await readFileStrict(f),true);if(tick!==nav)return;
    if(quarantine.has(d.id)){conflicts++;continue}
    const old=pending.get(d.id);
    if(old){
     if(JSON.stringify(old)===JSON.stringify(d))repeats++;
     else{pending.delete(d.id);quarantine.add(d.id);conflicts++}
    }else if(pending.size+quarantine.size<50)pending.set(d.id,d);
    else overflow++;
   }catch{if(tick!==nav)return;invalid++}
  }
  if(tick!==nav)return;
  const cancelFocused=document.activeElement===$('cancel-import7');docs=pending;blocked=quarantine;activeBatch=null;e.target.disabled=false;
  $('status7').textContent=`В подборке — ${docs.size}. Повторов — ${repeats}. Отклонено — ${invalid}. Конфликтов — ${conflicts}. Сверх лимита — ${overflow}.${blocked.size?' Исключены все версии спорных работ. Номеров в карантине — '+blocked.size+'.':''}`;
  const sel=$('filter7'),old=sel.value,keys=[...new Set([...docs.values()].map(d=>d.code))].sort();
  sel.innerHTML='<option value="">Все коды</option>'+keys.map(c=>`<option value="${c}">${c} · ${codeTitle(c)}</option>`).join('');
  sel.value=keys.includes(old)?old:'';
  update7();if(cancelFocused||focused&&document.activeElement===document.body)$('import7').focus();
 };
 $('csv7').onclick=()=>downloadFile('V7-group.csv','text/csv;charset=utf-8','\ufeff'+csv);
 $('paper7').onclick=()=>window.print();
 $('close7').onclick=()=>launch('710',true);update7();
}

function home(previous='',preferred='CD'){
 window.StudyAccess?.allowLanguages?.();revokeDownloads();order='AB';mode='solo';hand='wide';round=0;results=[];active=null;usedHelp=false;
 draw(0,'Сверка сообщения','<p>Две истории за 15 минут. Передайте сообщение, сверьте его с источником и учтите новые сведения.</p><div class="card"><div class="k">Настройки занятия</div><label>Кто участвует<select id="mode"><option value="solo">Я один · проверка памяти</option><option value="trio">Трое · передача между участниками</option></select></label><p></p><label>Комплект и порядок<select id="order"><option value="AB">А → Б · вход, затем коридор</option><option value="BA">Б → А · коридор, затем вход</option></select></label><p id="course-note" class="band"></p><label>Расположение действий<select id="hand"><option value="wide">На всю ширину телефона</option><option value="left">Слева</option><option value="right">Справа</option></select></label>'+actions(btn('begin','Начать занятие →'))+'</div><details><summary>Печать выбранной пары</summary><p>Для каждого комплекта подготовлены две страницы участника и отдельный ключ с вводными и разбором. Задания рассчитаны на чтение ведущим.</p>'+actions(btn('pupil','Листы участника',false)+btn('leader','Ключ ведущего',false))+'</details>'+gloss+'<details><summary>Инструкция ведущему</summary><p>Первый читает вводную и передаёт её второму без третьего. Второй пересказывает третьему. Третий отмечает услышанное. Во втором раунде разрешите один обратный пересказ и одно исправление. Сохраните роли для сравнения.</p><p>Две минуты на подготовку, четыре на каждую передачу, три на разбор, две на обсуждение. Упражнение не оценивает практические медицинские навыки.</p></details><div class="card"><div class="k">Преподавателю</div><h2>Разобрать занятия группы</h2><p>Соберите локальный итог из файлов V5.1 и V6. Повторные выгрузки одной попытки будут учтены один раз.</p>'+btn('collect','Открыть сводки',false)+'</div>');
 $('page').querySelector('.card').insertAdjacentHTML('beforebegin','<div class="shortcut"><div><b>Проверка доклада · V7</b><p class="small">Тренировка по коду или самостоятельно</p></div>'+btn('adaptive','Открыть',false)+'</div>');
 $('adaptive').onclick=()=>launch();
 setupCourse(previous,['en','zh'].includes(window.StudyAccess?.language?.())?'AB':preferred);
 $('collect').onclick=collector;
 $('begin').onclick=()=>{order=$('order').value;mode=$('mode').value;hand=$('hand').value;if(!['AB','BA'].includes(order))window.StudyAccess?.requireRussian?.();source()};
}
function source(){
 if(!['AB','BA'].includes(order))window.StudyAccess?.requireRussian?.();
 usedHelp=false;active=null;
 draw(1,scene().name,'<p>'+(mode==='solo'?'Прочитайте и запомните сообщение.':'Участник 1. Прочитайте сообщение про себя. Третий участник не должен слышать первую передачу.')+'</p><div class="hero"><div class="k">Первая запись · '+scene().time+'</div><p class="big">'+scene().text+'</p></div>'+actions(btn('hide','Скрыть сообщение →')));
 $('hide').onclick=()=>mode==='solo'?choose():handoff();
}
function handoff(){
 draw(2,'Передайте сведения','<div class="card"><h2>Участник 2</h2>Выслушайте первого участника и перескажите сообщение третьему. '+(round?'Попросите третьего повторить услышанное. Можно исправить одну деталь.':'В этот раз передайте рассказ без обратной проверки.')+'</div>'+actions(btn('receiver','Передать третьему →')));
 $('receiver').onclick=choose;
}
function choose(){
 const indices=[0,1,2,3,4,5,6,7,8];
 for(let i=8;i;i--){const j=Math.floor(Math.random()*(i+1));[indices[i],indices[j]]=[indices[j],indices[i]]}
 draw(2,'Что было в сообщении?','<p>Отметьте только то, что '+(mode==='solo'?'вы прочитали.':'вам передали.')+' Если факт не упоминали, оставьте поле пустым.</p>'+indices.map(i=>'<label class="option"><input type="checkbox" value="'+i+'">'+scene().facts[i]+'</label>').join('')+actions(btn('grade','Сверить сообщение')));
 $('grade').onclick=()=>{
 const ids=[...$('page').querySelectorAll('input:checked')].map(e=>Number(e.value));
 if(!ids.length&&!confirm('Завершить с пустым ответом и отметить шесть пропусков?'))return;
 const lost=[0,1,2,3,4,5].filter(x=>!ids.includes(x)),extra=ids.filter(x=>x>=6),conflicts=scene().pairs.filter(([a,b])=>ids.includes(a)&&ids.includes(b));
 active={story:key(),matched:6-lost.length,missed:lost.length,added:extra.length,conflicts:conflicts.length};
 const listing=xs=>xs.length?'<ul>'+xs.map(i=>'<li>'+scene().facts[i]+'</li>').join('')+'</ul>':'Нет';
 const contradiction=conflicts.length?'<div class="note"><b>Одновременно выбраны несовместимые фразы</b>'+conflicts.map(pair=>listing(pair)).join('')+'</div>':'';
 draw(3,'Что изменилось в пересказе',stats(active)+'<div class="card"><h2>Пропущено</h2>'+listing(lost)+'</div><div class="card"><h2>Добавлено или искажено</h2>'+listing(extra)+'</div>'+contradiction+'<details><summary>Сверить с оригиналом</summary>'+scene().text+'</details>'+actions(btn('claims','Проверить источник →')));
 $('claims').onclick=claims;
 };
}
function stats(r){return '<div class="stats"><div><b>'+r.matched+'/6</b>Сохранено</div><div><b>'+r.missed+'</b>Пропущено</div><div><b>'+r.added+'</b>Добавлено</div></div>'}
function claims(){
 const selects=scene().claims.map(([q],i)=>'<div class="card"><label>'+q+'<select id="q'+i+'"><option value="">Выберите ответ</option>'+Object.entries(options).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label><div id="answer'+i+'"></div></div>').join('');
 draw(4,'Где это сказано?','<div class="hero">'+scene().text+'</div>'+gloss+selects+'<p id="warning" role="alert"></p>'+actions(btn('proof','Проверить три утверждения')));
 const helper=$('helper'),helperEpoch=nav;
 const observe=records=>{if(nav===helperEpoch&&(helper.open||records.some(r=>r.attributeName==='open'&&r.oldValue===null)))usedHelp=true};
 helper.ontoggle=()=>{if(nav===helperEpoch&&helper.open)usedHelp=true};
 // A native toggle event can coalesce a rapid open + close. Observe the actual
 // open attribute history and drain pending records immediately before grading.
 if(typeof MutationObserver==='function'){
  helperObserver=new MutationObserver(observe);
  helperObserver.observe(helper,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
 }
 const summary=helper.querySelector('summary');
 const markIfOpening=()=>{if(!helper.open)usedHelp=true};
 // Pointer/keyboard activation of summary is conservative fallback; marking
 // an intentional activation is safer than silently recording 'without help'.
 summary.addEventListener('click',markIfOpening);
 stopHelp=()=>{summary.removeEventListener('click',markIfOpening);helper.ontoggle=null};
 $('proof').onclick=()=>{
 const qs=[0,1,2].map(n=>$('q'+n)),blank=qs.find(q=>!q.value);
 if(blank){$('warning').textContent='Выберите ответ к каждому утверждению.';blank.focus();return}
 if(helperObserver)observe(helperObserver.takeRecords());
 active.supported=0;active.helper=usedHelp||helper.open;releaseHelper();
 scene().claims.forEach(([,correct,why],i)=>{
 const right=qs[i].value===correct;if(right)active.supported++;qs[i].disabled=true;
 const answer=$('answer'+i);answer.className=right?'hint':'note';answer.textContent=(right?'Верно. ':'Не совпало. ')+options[correct]+'. '+why;
 });
 $('warning').textContent='Проверено верно '+active.supported+' из 3. '+(active.helper?'Справочник открыт во время этой проверки.':'Справочник не открывался во время этой проверки.');
 $('proof').parentElement.innerHTML=btn('later','Открыть уточнение →');
 $('later').onclick=update;window.StudyAccess?.refresh?.();$('later').focus();
 };
}
function update(){
 const s=scene();
 draw(5,'Пришло уточнение','<div class="pair"><div class="card"><p class="k">Первая запись · '+s.time+'</p>'+s.old+'</div><div class="card"><p class="k">Повторное наблюдение · '+s.later+'</p>'+s.revision+'</div></div><div class="card"><label>Что войдёт в новое сообщение?<select id="change"><option value="">Выберите формулировку</option>'+(revisionChoices(key()).map(t=>'<option value="'+t+'">'+t+'</option>').join(''))+'<option value="both">Одновременно укажу оба количества без времени.</option></select></label></div><p id="change-result" role="status"></p>'+actions(btn('compare','Сверить записи')));
 $('compare').onclick=()=>{
 if(!$('change').value){$('change-result').textContent='Сначала выберите новый вариант.';$('change').focus();return}
 active.updated=$('change').value===s.next;$('change').disabled=true;
 $('change-result').textContent=(active.updated?'Верно. ':'Проверьте время наблюдения. ')+s.next+' Первая запись остаётся в истории.';
 results.push({...active});$('compare').parentElement.innerHTML=btn('next',round?'Открыть итог':'Следующая история →');
 $('next').onclick=()=>{if(round)finish();else{round++;source()}};window.StudyAccess?.refresh?.();$('next').focus();
 };
}
function makeReceipt(){
 const bytes=new Uint8Array(12);crypto.getRandomValues(bytes);
 return [...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
}
function validateSummary(raw){
 const doc=JSON.parse(raw);
 // Only accept the wire format produced by this version. Excludes duplicate keys, extra text and non-canonical numbers.
 if(JSON.stringify(doc,null,2)!==raw.replace(/\r\n/g,'\n'))throw Error('format');
 const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===list;
 if(!keys(doc,'exercise,mode,order,receipt,rounds,schema')||!['plan2-v5-summary-1','plan2-v6-summary-1'].includes(doc.schema)||doc.exercise!=='synthetic'||
 typeof doc.receipt!=='string'||!/^[a-f0-9]{24}$/.test(doc.receipt)||!['solo','trio'].includes(doc.mode)||
 !(doc.schema==='plan2-v5-summary-1'?['AB','BA']:allowedOrders).includes(doc.order)||!Array.isArray(doc.rounds)||doc.rounds.length!==2)throw Error('schema');
 doc.rounds.forEach((r,i)=>{
  if(!keys(r,'added,conflicts,helper,matched,missed,story,supported,updated')||r.story!==doc.order[i]||
     typeof r.helper!=='boolean'||typeof r.updated!=='boolean')throw Error('round');
  if(![r.matched,r.missed,r.added,r.conflicts,r.supported].every(v=>Number.isSafeInteger(v)&&v>=0)||
    r.matched+r.missed!==6||r.added>3||r.supported>3||
    r.conflicts>Math.min(r.matched,r.added)||r.conflicts<Math.max(0,r.matched+r.added-6))throw Error('counts');
 });
 return {schema:doc.schema,exercise:doc.exercise,receipt:doc.receipt,mode:doc.mode,order:doc.order,
 rounds:doc.rounds.map(r=>({story:r.story,matched:r.matched,missed:r.missed,added:r.added,conflicts:r.conflicts,supported:r.supported,helper:r.helper,updated:r.updated}))};
}
function nextOrder(seen,reason){
 const priorities=['CD','GH','GH','GH','EF'];
 const sorted=[priorities[reason]||'CD','CD','EF','GH','AB'];
 return sorted.find(p=>!seen.has(p[0])&&!seen.has(p[1]));
}
function downloadFile(filename,type,content){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));pendingDownloads.add(url);a.href=url;a.download=filename;
 try{a.click()}finally{setTimeout(()=>{if(pendingDownloads.delete(url))URL.revokeObjectURL(url)},30000)}
}
function patterns(rows){
 const counts=[r=>r.missed>0,r=>r.added>0,r=>r.conflicts>0,r=>r.supported<3,r=>!r.updated].map(test=>rows.filter(test).length);
 const largest=Math.max(...counts);
 const pick=largest?counts.indexOf(largest):-1;
 const explanation=pick<0?'В выбранных раундах нет ошибок по пяти признакам. Попробуйте другую пару и объясните свой выбор.':prompts[pick];
 const bars=counts.map((n,i)=>'<div class="measure"><span>'+issueLabels[i]+'</span><b>'+n+' из '+rows.length+'</b><progress max="'+rows.length+'" value="'+n+'" aria-label="'+issueLabels[i]+'"></progress></div>').join('');
 return {pick,counts,html:'<div class="insights"><h2>Что разобрать с группой</h2><p>Число раундов, где встретилась хотя бы одна такая ошибка. Один раунд может попасть в несколько строк.</p>'+bars+
 '<div class="hint"><b>'+(pick<0?'Следующий шаг':'Чаще встречается · '+issueLabels.filter((l,i)=>counts[i]===largest).join(' и '))+'</b><p>'+explanation+'</p></div></div>'};
}
function studentSheets(seq,teacher){
 const content=[...seq].map((id,i)=>{
 const s=scenes[id];
 const rows=[3,8,2,4,0,6,1,7,5];
 return '<section class="sheet"><p class="k">Первая помощь сотрудникам полиции · V6 · '+(teacher?'Только ведущему':'Участнику')+' · '+seq+' / '+(i+1)+'</p><h2>'+s.name+'</h2>'+
 (teacher?'<p><b>Вводная для чтения · '+s.time+'</b></p><p>'+s.text+'</p><h3>Сверка первой передачи</h3><ol>'+rows.map(n=>'<li>'+(n<6?'Верно':'Искажение')+' — '+s.facts[n]+'</li>').join('')+'</ol><h3>Три утверждения</h3><ol>'+s.claims.map(([,v,why])=>'<li><b>'+options[v]+'.</b> '+why+'</li>').join('')+'</ol><h3>Вторая запись · '+s.later+'</h3><p>'+s.revision+'<br>Ожидаемая формулировка — '+s.next+'</p><p class="note">Считайте пропуски и добавления отдельно. Пары противоречий по номерам строк — '+s.pairs.map(pair=>pair.map(n=>rows.indexOf(n)+1).join(' и ')).join(', ')+'.</p>':
 '<p>Выслушайте сообщение. Сначала перескажите его своими словами. Затем отметьте услышанные сведения.</p><div class="lines"></div><ol>'+rows.map(n=>'<li>□　'+s.facts[n]+'</li>').join('')+'</ol><h3>Проверка источника</h3><p>После повторного чтения напротив каждой фразы отметьте «да», «нет» или «сведений нет».</p><ol>'+s.claims.map(([q])=>'<li>'+q+'　__________</li>').join('')+'</ol><h3>Уточнение</h3><p>Выслушайте вторую запись и напишите, что изменилось.</p><div class="lines"></div>')+
 '<p class="footline">Вымышленная ситуация · Сверка сообщения · Лист '+(i+1)+' из 2</p></section>';
 }).join('');
 const panel=document.createElement('div');panel.id='sheets';panel.lang='ru';panel.innerHTML=content;
 document.body.append(panel);document.body.classList.add('sheet-print');
 try{window.print()}finally{document.body.classList.remove('sheet-print');panel.remove()}
}
function setupCourse(previous,preferred){
 const selected=preferred||'CD';
 const displayOrder=seq=>[...seq].map(i=>scenes[i].name).join(' → ');
 $('order').innerHTML=packs.map(([p,title])=>'<optgroup label="'+title+'">'+[p,p[1]+p[0]].map(seq=>'<option value="'+seq+'">'+seq+' · '+title+(p===seq?'':' · наоборот')+'</option>').join('')+'</optgroup>').join('');
 $('order').value=selected;
 function inform(){
  const seq=$('order').value;
  $('course-note').textContent=displayOrder(seq)+(previous&&[...seq].some(c=>previous.includes(c))?' · В предыдущем занятии эта пара уже встречалась.':'');
 }
 const localizeOptions=()=>{const foreign=['en','zh'].includes(window.StudyAccess?.language?.());for(const opt of $('order').options)opt.disabled=foreign&&!['AB','BA'].includes(opt.value);if(foreign&&!['AB','BA'].includes($('order').value))$('order').value='AB';inform()};
 localizeOptions();$('order').onchange=inform;window.StudyAccess?.setLanguageHook?.(localizeOptions);
 $('pupil').onclick=()=>studentSheets($('order').value,false);
 $('leader').onclick=()=>studentSheets($('order').value,true);
}
function collector(){
 window.StudyAccess?.requireRussian?.();
 const docs=new Map();
 let batch=0,csv='',stagedBatch=null;
 draw(0,'Сводки группы','<p>Добавьте до 50 исходных JSON из «Сверки сообщения» V5.1 или V6. Данные обрабатываются на этом устройстве. После выхода подборка очищается.</p>'+
 '<div class="card screen"><label>Сводки участников<input id="reports" type="file" accept=".json,application/json" multiple></label><p id="import-status" role="status"></p>'+actions(btn('cancel-reports','Отменить чтение файлов',false))+'</div>'+
 '<div id="filters" class="pair screen" hidden><label>Комплект<select id="course"><option value="">Все комплекты</option>'+packs.map(([p,t])=>'<option value="'+p+'">'+t+'</option>').join('')+'</select></label><label>Формат<select id="groupMode"><option value="">Все форматы</option><option value="solo">Самостоятельно</option><option value="trio">Тройки</option></select></label></div>'+
 '<p class="hint">Точные малые ячейки и повторные выгрузки — внутренний материал, а не анонимная публикация. Не публикуйте эти данные открыто и не сравнивайте людей.</p><div id="analysis" aria-live="polite"></div><div id="totals"></div>'+actions(btn('end','Закрыть и очистить')+btn('print-group','Печать',false)+btn('csv','Скачать таблицу CSV',false)));
 disposeView=()=>{batch++;docs.clear();stagedBatch?.clear();stagedBatch=null};
 const lock=v=>{for(const id of ['print-group','csv'])$(id).disabled=v};
 lock(true);$('cancel-reports').disabled=true;
 $('end').onclick=()=>{batch++;docs.clear();home()};
 $('print-group').onclick=()=>window.print();
 $('csv').onclick=()=>downloadFile('V6-group.csv','text/csv;charset=utf-8','\ufeff'+csv);
 function render(){
  const course=$('course').value, format=$('groupMode').value;
  const subset=[...docs.values()].filter(d=>(!course||course.includes(d.order[0]))&&(!format||d.mode===format));
  $('filters').hidden=!docs.size;lock(!subset.length||Boolean(stagedBatch));$('cancel-reports').disabled=!stagedBatch;
  $('analysis').replaceChildren();$('totals').replaceChildren();csv='';
  if(!subset.length){if(docs.size)$('analysis').textContent='Для выбранных условий сводок нет.';return}
  const matrix=new Map(),rows=[];
  for(const d of subset)d.rounds.forEach((r,i)=>{
   const labels=[d.schema==='plan2-v5-summary-1'?'V5.1':'V6',d.mode==='trio'?'Тройка':'Самостоятельно',d.order,'Раунд '+(i+1),r.story,r.helper?'Со справочником':'Без справочника'];
   const k=labels.join(' · '),g=matrix.get(k)||{labels,n:0,correct:0,lost:0,extra:0,conflict:0,proof:0,changed:0};
   g.n++;g.correct+=r.matched;g.lost+=r.missed;g.extra+=r.added;g.conflict+=r.conflicts;g.proof+=r.supported;g.changed+=Number(r.updated);
   matrix.set(k,g);rows.push(r);
  });
  const result=patterns(rows);
  const seen=new Set([...docs.values()].flatMap(d=>[...d.order])),next=nextOrder(seen,result.pick);
  const repeat=next||nextOrder(new Set(),result.pick);
  $('analysis').innerHTML='<div class="report"><p class="k">Сводок — '+subset.length+' из '+docs.size+' · Раундов — '+rows.length+'</p><p>'+($('course').selectedOptions[0].textContent)+' / '+$('groupMode').selectedOptions[0].textContent+'</p>'+result.html+
  '<p class="small">Счётчики относятся к раундам. Число уникальных участников и эффект обучения по ним определить нельзя. Ниже отдельно указаны версия, формат, порядок и подсказки.</p><h2>Следующая пара</h2><p><b>'+courseName(repeat)+'</b> · '+repeat+'</p><p>'+(next?'Эта пара не встречалась в загруженных файлах. Уточните у группы, знакомы ли ей сюжеты.':'Все пары уже встречались. Это повторение знакомой ситуации.')+'</p>'+
  actions(btn('follow','Выбрать для занятия')+btn('pupil-next','Листы участника',false)+btn('leader-next','Ключ ведущего',false))+'</div>';
  const taskCode=routeCode(0,result.pick+1);
  $('analysis').insertAdjacentHTML('beforeend','<div class="shortcut"><div><b>Тренировка V7 · '+taskCode+'</b><p>'+codeTitle(taskCode)+'</p></div>'+btn('assign-from-v6','Назначить по ошибкам',false)+'</div>');
  $('assign-from-v6').onclick=()=>{if(confirm('Открыть задание V7? Сначала сохраните сводку группы.'))launch(taskCode,true)};
  $('follow').onclick=()=>{if(confirm('Перейти к выбранному занятию? Сводки будут очищены. Если нужен отчёт, сначала скачайте таблицу CSV.')){batch++;docs.clear();home('',repeat);if(format)$('mode').value=format}};
  $('pupil-next').onclick=()=>studentSheets(repeat,false);
  $('leader-next').onclick=()=>studentSheets(repeat,true);
  const groups=[...matrix.entries()].sort(([a],[b])=>a.localeCompare(b,'ru'));
  const table=[['Версия','Формат','Порядок','Раунд','Сюжет','Справочник','Попыток','Сохранено','Пропущено','Добавлено','Противоречий','Верных суждений','Учли уточнение']];
  $('totals').innerHTML=groups.map(([label,g])=>{
   table.push([...g.labels,g.n,g.correct,g.lost,g.extra,g.conflict,g.proof,g.changed]);
   return '<div class="card"><h2>'+label+'</h2><p>Попыток — '+g.n+'. Сохранено фактов — '+g.correct+' из '+6*g.n+'. Пропущено — '+g.lost+'. Добавлено — '+g.extra+'. Противоречий — '+g.conflict+'.</p><p>Верных суждений — '+g.proof+' из '+3*g.n+'. Учли уточнение — '+g.changed+' из '+g.n+'.</p></div>'
  }).join('')+'<p class="hint">Сводка не подтверждает авторство. Не используйте её для выставления оценок.</p>';
  csv=table.map(fields=>fields.join(';')).join('\r\n')+'\r\n';
 }
 $('course').onchange=render;$('groupMode').onchange=render;
 $('cancel-reports').onclick=()=>{if(!stagedBatch)return;++batch;stagedBatch.clear();stagedBatch=null;$('reports').disabled=false;render();$('import-status').textContent='Чтение файлов отменено. Предыдущая сводка и условия сохранены.';$('reports').focus()};
 $('reports').onchange=async e=>{
 const focused=document.activeElement===e.target,files=Array.from(e.target.files);e.target.value='';
 if(!files.length)return;
 const phase=++batch,at=nav,status=$('import-status');
 if(stagedBatch){stagedBatch.clear();stagedBatch=null}
 if(files.length>50){$('reports').disabled=false;render();status.textContent='Выберите до 50 файлов. Сводка осталась прежней.';return}
 const staged=new Map(docs);stagedBatch=staged;
 $('reports').disabled=true;lock(true);$('cancel-reports').disabled=false;if(focused)$('cancel-reports').focus();status.textContent='Проверяем файлы… Предыдущий итог сохранён до завершения.';
 let fresh=0,repeat=0,conflict=0,bad=0,limit=0;
 for(const f of files){
  if(phase!==batch||nav!==at)return;
  try{
   if(f.size>4096)throw Error('limit');
   const d=validateSummary(await readFileStrict(f));
   if(phase!==batch||nav!==at)return;
   if(staged.has(d.receipt)){
    if(JSON.stringify(staged.get(d.receipt))===JSON.stringify(d))repeat++;else conflict++;
   }else if(staged.size>=50)limit++;else{staged.set(d.receipt,d);fresh++}
  }catch{if(phase!==batch||nav!==at)return;bad++}
 }
 if(phase!==batch||nav!==at)return;
 const cancelFocused=document.activeElement===$('cancel-reports');docs.clear();staged.forEach((v,k)=>docs.set(k,v));staged.clear();stagedBatch=null;
 $('reports').disabled=false;
 status.textContent='Новых — '+fresh+'. Повторов — '+repeat+'. Конфликтов номера — '+conflict+'. Неверный формат — '+bad+'. Сверх лимита — '+limit+'. Всего принято — '+docs.size+'.';
 render();if(cancelFocused||focused&&document.activeElement===document.body)$('reports').focus();
 };
}
function finish(){
 let receipt=null;try{receipt=makeReceipt()}catch{}
 const advice=patterns(results),repeat=nextOrder(new Set([...order]),advice.pick);
 const body=results.map((r,i)=>'<div class="card"><p class="k">Раунд '+(i+1)+' · История '+r.story+'</p>'+stats(r)+'<p>Противоречий в ответе — '+r.conflicts+'. Верных суждений об источнике — '+r.supported+' из 3. '+(r.helper?'Справочник открыт во время проверки утверждений.':'Справочник не открывался во время проверки утверждений.')+'</p><b>'+(r.updated?'Уточнение внесено.':'Вернитесь к смене времени наблюдения.')+'</b></div>').join('');
 draw(10,'Два раунда завершены','<p>'+(mode==='solo'?'Индивидуальная тренировка памяти.':'Передача в тройке. Во втором раунде можно было уточнить пересказ.')+'</p>'+body+'<div class="hint"><b>Вопрос для разбора</b><p>Где наблюдение превратилось в предположение? Какие слова помогли бы передать сообщение точнее?</p></div><p class="small">Истории различаются. По двум попыткам нельзя судить об эффективности метода. В выгрузке только счётчики, порядок, формат занятия и случайный номер попытки.</p><div class="card"><h2>Следующая тренировка</h2><p>'+(prompts[advice.pick]||'Потренируйтесь на другой паре и объясните выбор.')+'</p><b>'+courseName(repeat)+' · '+repeat+'</b>'+actions(btn('new-pair','Перейти к другой паре',false))+'</div>'+actions(btn('download','Скачать сводку JSON')+btn('paper','Печать',false)+btn('clear','Завершить и очистить',false)));
 const data=receipt?JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode,order,rounds:results},null,2):null;
 $('download').disabled=!data;if(!data)$('download').parentElement.insertAdjacentHTML('beforebegin','<p role="status" class="note">На устройстве недоступен генератор случайных чисел. Выгрузка отключена; итог можно распечатать.</p>');
 $('download').onclick=()=>{if(data)downloadFile('V6-'+receipt.slice(0,8)+'.json','application/json',data)};
 $('page').insertAdjacentHTML('beforeend','<div class="shortcut"><p>Отработать трудный навык на новых примерах</p>'+btn('practice7','Тренировка V7',false)+'</div>');
 $('practice7').onclick=()=>{if(confirm('Продолжить в V7? Сначала скачайте сводку, если она нужна.'))launch(routeCode(0,advice.pick+1))};
 $('new-pair').onclick=()=>{if(confirm('Начать новое занятие? Сначала скачайте сводку, если она понадобится.')){const old=mode,side=hand;home(order,repeat);$('mode').value=old;$('hand').value=side}};
 $('paper').onclick=()=>window.print();$('clear').onclick=()=>home();
}
$('restart').onclick=()=>{if(confirm('Очистить текущие ответы и вернуться к началу?'))home()};
window.addEventListener('pageshow',event=>{if(event.persisted)home()});
window.addEventListener('pagehide',()=>{resetNavigation();revokeDownloads()});
home();
if(location.hash==='#group')collector();
else if(location.hash==='#teacher')launch('710',true);
else if(location.hash==='#desk')desk();
else if(location.hash==='#adaptive'||$('study').dataset.default==='adaptive')launch();
})();

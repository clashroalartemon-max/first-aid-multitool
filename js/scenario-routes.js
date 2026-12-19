/* Composite field exercises. The original, translated scenes stay in bank.json.
   Keys below are stable across languages. Each follow-up describes a new event,
   irrespective of an incorrect answer to the previous prompt. */
(function (root) {
  "use strict";
  const cases = {
    pravo: [
      "Человек в сознании согласен говорить, но не хочет, чтобы толпа слышала подробности. Как организовать разговор?|Попросить окружающих отойти и уточнить жалобы спокойно|Громко повторять каждую жалобу для свидетелей|Перестать уточнять состояние|Уважайте просьбу человека, сохраняя возможность общения и наблюдения.",
      "The person is alert and willing to talk but asks for privacy. What can you do?|Ask others to step back and ask about symptoms calmly|Repeat each complaint loudly for witnesses|Stop asking about their condition|Respect their request while maintaining communication and observation.",
      "伤员清醒，愿意交流但希望保护隐私。如何处理？|请围观者后退，平静询问症状|向众人大声重复每项症状|不再询问情况|尊重当事人意愿，同时保持沟通和观察。"
    ],
    safety: [
      "Волонтёр хочет пройти за ограждение за аптечкой. Угроза ещё не устранена.|Остановить его и запросить комплект с безопасной стороны|Разрешить быстро забрать аптечку|Направить вслед второго помощника|Наличие аптечки не устраняет опасность для спасателя.",
      "A volunteer wants to cross a barrier for a first aid kit. The hazard remains.|Stop them and request a kit from the safe side|Let them collect it quickly|Send a second helper after them|A first aid kit does not remove a hazard to rescuers.",
      "一名志愿者想越过警戒线取急救包，危险仍在。|制止并从安全区获取急救包|让他快速取回|再派一人跟随|取急救包不能消除救援者面临的危险。"
    ],
    call: [
      "Связь восстановлена. Напарник считает, что вызов уже приняли, но подтверждения нет.|Уточнить у диспетчера, зарегистрирован ли вызов, повторить данные при необходимости|Ждать прибытия без проверки|Считать набор номера подтверждением вызова|При обрыве связи важно убедиться, что сообщение получено.",
      "The line is back. A colleague assumes the call went through, but there was no confirmation.|Confirm the call with dispatch and repeat details if needed|Wait for help without checking|Assume dialling confirms the call|After a dropped call, establish whether dispatch received the information.",
      "通信恢复，同伴认为已受理但未得到确认。|与调度员核实，必要时再次报告|不核实就等待|把拨号当作受理确认|断线后需要确认调度员收到了信息。"
    ],
    bleed: [
      "Наружное кровотечение удалось остановить. Что важно проверить при повторном осмотре?|Нет ли возобновления кровотечения и изменений сознания или дыхания|Только наличие бинтов в запасе|Только время прибытия скорой|После остановки кровотечения наблюдение продолжают до передачи пострадавшего.",
      "External bleeding has been controlled. What matters at reassessment?|Look for renewed bleeding and changes in responsiveness or breathing|Check only spare bandages|Check only the ambulance arrival time|Continue monitoring after bleeding control until handover.",
      "外出血已经控制，复查时应注意什么？|是否再次出血，意识或呼吸是否改变|只查备用绷带|只查救护车到达时间|止血后仍需持续观察，直至交接。"
    ],
    cpr: [
      "Во время СЛР диспетчер просит уточнить ориентир. Рядом свободный помощник.|Поручить помощнику вести разговор, продолжая СЛР|Прервать СЛР для поиска адреса|Оставить звонок без ответа и отправить помощника за документами|Распределение ролей позволяет поддерживать связь без лишних пауз в СЛР.",
      "During CPR, dispatch asks for a landmark. A helper is free.|Have the helper speak to dispatch while CPR continues|Pause CPR to look up the address|Ignore the call and send the helper for paperwork|Dividing roles keeps communication open without unnecessary CPR pauses.",
      "心肺复苏时调度员询问地标，有助手空闲。|让助手通话，同时继续心肺复苏|暂停复苏查地址|忽略来电，让助手找证件|分工有助于保持联系，避免不必要的复苏中断。"
    ],
    choke: [
      "Предмет удалён, дыхание восстановилось. Что уточнить для передачи бригаде?|Дышит ли человек свободно сейчас, что изменилось и какие приёмы применяли|Только название продукта|Только личные данные очевидца|Передайте изменения дыхания и уже выполненные действия. Продолжайте наблюдение.",
      "The object has been removed and breathing has resumed. What do you clarify for handover?|Current breathing, changes and manoeuvres used|Only the food involved|Only the witness’s personal details|Report breathing changes and interventions and continue monitoring.",
      "异物已排出，呼吸恢复。交接前要确认什么？|当前呼吸是否通畅、发生的变化和已用手法|只问食物名称|只问目击者身份|报告呼吸变化和已采取的措施，并持续观察。"
    ],
    trauma: [
      "При подробном осмотре после срочных мер человек говорит о новой боли и показывает другую область. Что делать?|Уточнить жалобу и осмотреть область без лишних движений|Попросить резко повторить болезненное движение|Ограничиться первой замеченной травмой|Первое повреждение может быть не единственным. Новые жалобы важны для осмотра и передачи.",
      "After urgent care the person reports pain in another area. What next?|Clarify symptoms and inspect without unnecessary movement|Ask them to repeat the painful movement quickly|Focus solely on the first injury|There may be several injuries. New symptoms matter for assessment and handover.",
      "采取紧急措施后，伤员表示另一处也疼痛。下一步怎样做？|询问并检查该处，避免不必要的移动|要求快速重复疼痛动作|只关注最初的损伤|可能有多处受伤，新症状对检查和交接很重要。"
    ],
    burn: [
      "Источник воздействия устранён. Очевидец знает, как долго оно длилось. Что уточнить?|Вид воздействия, длительность и какие участки пострадали|Только марку одежды|Только адрес ближайшей аптеки|Условия и длительность воздействия помогают бригаде понять механизм повреждения.",
      "The exposure has ended. A witness knows its duration. What do you ask?|Type and duration of exposure and areas affected|Only the clothing brand|Only the nearest pharmacy’s address|The circumstances and duration help responders understand the injury.",
      "危险因素已消除，目击者知道持续时间。要问什么？|暴露类型、持续时间及受影响部位|只问衣服品牌|只问附近药店地址|暴露情况和时间有助于救援人员了解损伤机制。"
    ],
    poison: [
      "В безопасной зоне свидетель сообщает о возможной причине, но не уверен. Что передать?|Предполагаемый фактор, время контакта и видимые признаки с оговоркой о неопределённости|Назвать предполагаемую причину подтверждённой|Отправить свидетеля за образцом опасного вещества|Сообщайте важные детали без дополнительного риска и отделяйте предположения от фактов.",
      "In a safe area a witness suggests a possible cause but is unsure. What do you report?|Possible exposure, timing and signs, making uncertainty clear|Report the suspected cause as confirmed|Send the witness to collect a hazardous sample|Share relevant details without creating risk and distinguish facts from guesses.",
      "安全区内，目击者提出可能的原因，但并不确定。如何报告？|报告可能的因素、接触时间及体征，说明不确定性|把猜测当作确诊|让目击者采集危险物质|在不增加风险的情况下报告重要细节，区分事实和推测。"
    ],
    water: [
      "Состояние изменилось до прибытия бригады. Помощник может связаться с диспетчером. Что ему поручить?|Сообщить, что изменилось в сознании и дыхании, и время изменения|Оставить первоначальные сведения без уточнений|Перезвонить только после установления диагноза|Изменение наблюдаемых признаков важно для экстренных служб.",
      "The condition changes before the crew arrives. A helper can contact dispatch. What should they do?|Report changes in responsiveness and breathing and when they occurred|Leave the initial information unchanged|Call only after a diagnosis is established|Changes in observable signs matter to emergency services.",
      "救护人员尚未到达，情况出现变化，有助手可联系调度员。应如何安排？|报告意识和呼吸变化及时间|不更新最初的信息|等确诊后再联系|急救人员需要了解可观察到的体征变化。"
    ],
    contact: [
      "Диспетчер не расслышал адрес. Связь прерывается.|Сначала повторить место и номер для связи|Перечислить все действия с самого начала|Ждать, пока оператор сам определит место|При обрыве связи у диспетчера должны остаться ориентиры и контакт.",
      "The dispatcher missed the address. The line is breaking up.|Repeat the location and callback number first|List all actions from the beginning|Wait for automatic location detection|The dispatcher needs a location and a way to call back if the connection drops.",
      "调度员没听清地址，信号断断续续。|先重复位置和回拨号码|从头叙述所有处置过程|等系统自动定位|通话中断时，调度员仍需知道地点和联系方式。"
    ],
    access: [
      "Основной въезд закрыт. Есть свободный помощник и безопасный обход.|Сообщить объезд и направить помощника встретить бригаду|Оставить прежнюю точку встречи|Всей группой идти открывать въезд|Уточнение пути позволяет встретить бригаду, не прерывая помощь.",
      "The main entrance is closed. A helper and a safe alternate route are available.|Report the detour and send the helper to meet the crew|Keep the original meeting point|Send the whole team to open the entrance|Updating the route lets the crew reach the scene without interrupting care.",
      "主入口关闭，有空闲的助手和安全的绕行路线。|告知绕行路线，让助手接应|仍在原地点等候|全员前去打开入口|更新路线，接应救护人员，同时保持救助不中断。"
    ],
    crowd: [
      "На безопасной границе собрались прохожие. Проход для служб сужается.|Поручить помощнику освободить проход|Расположить очевидцев в проходе для опроса|Отложить организацию прохода до приезда служб|Свободный путь нужен для доступа и выноса пострадавших.",
      "Bystanders at the safe perimeter are blocking access.|Ask a helper to clear the route|Interview witnesses in the passage|Wait for responders before clearing it|Responders need a clear route both in and out.",
      "围观者聚集在安全区边缘，挡住通道。|请助手疏通通道|在通道内询问目击者|等救援人员到达后再疏通|救援人员进出都需要畅通的道路。"
    ],
    danger: [
      "У границы места происшествия появился новый источник опасности. Люди направляются к нему.|Предупредить людей с безопасной позиции и обновить вызов|Подойти вплотную для съёмки|Отправить прохожего выяснить причину|При изменении обстановки безопасность оценивают заново.",
      "A new hazard appears at the perimeter and people are walking towards it.|Warn them from safety and update dispatch|Move close for a recording|Send a bystander to investigate|Reassess safety when conditions change.",
      "现场边缘出现新的危险，有人正走向那里。|从安全处警示众人并通知调度员|靠近拍摄|让路人过去查明原因|情况变化时应重新评估安全。"
    ],
    count: [
      "Обнаружен ещё один пострадавший. Службам уже передали прежнее число.|Обновить число и сообщить известные признаки состояния|Ждать точных диагнозов у всех|Передать только фамилии очевидцев|Для направления сил важны число пострадавших и наблюдаемые признаки.",
      "Another casualty is found after the first count was reported.|Update the count and report observable signs|Wait for confirmed diagnoses|Report only the witnesses’ names|Dispatch needs the casualty count and observable signs to plan resources.",
      "首次报告人数后又发现一名伤员。|更新人数并报告观察到的情况|等所有人确诊后再报告|只报目击者姓名|调度员需要人数和可见体征来安排救援。"
    ],
    witness: [
      "Свидетель дрожит, сбивается и не может сразу рассказать, что видел. Помощь продолжается.|Говорить спокойно и задавать по одному короткому вопросу|Попросить всех одновременно уточнять детали|Требовать немедленного подробного рассказа|Снизьте давление на человека. Выясняйте важные факты постепенно.",
      "A witness is shaking and struggling to speak while care continues.|Speak calmly and ask one short question at a time|Have everyone ask for details at once|Demand an immediate full account|Reduce pressure and clarify the important facts gradually.",
      "救助仍在进行，一名目击者发抖，说不清情况。|平静交流，每次只问一个简短问题|让大家同时追问细节|要求立即完整叙述|减轻压力，逐步了解重要事实。"
    ],
    time: [
      "Время начала известно лишь со слов свидетеля, который говорит «около десяти минут назад». Что передать?|Указать примерный интервал и источник|Назвать точную минуту без оговорки|Заменить это время временем своего прибытия|Отделяйте приблизительные сведения от зафиксированных вами событий.",
      "Only a witness can estimate onset, saying “about ten minutes ago”. What do you report?|Give the estimate and its source|State an exact minute with no qualification|Substitute your arrival time|Keep estimates separate from events you timed yourself.",
      "只有目击者说大约十分钟前开始。如何报告？|说明估计时间及来源|当作精确时间报告|用自己的到场时间代替|应区分估计时间和亲自记录的时间。"
    ],
    facts: [
      "Два очевидца называют разные причины. Диспетчер ждёт уточнений.|Передать наблюдения, отметить расхождение|Выбрать наиболее уверенный рассказ как факт|Отложить ответ до согласия свидетелей|Наблюдаемые признаки и версии очевидцев передают раздельно.",
      "Two witnesses disagree about the cause. Dispatch asks for details.|Give observations and flag the disagreement|Report the more confident account as fact|Wait for witnesses to agree|Separate observable signs from witness accounts.",
      "两名目击者对原因说法不一，调度员要求补充信息。|报告所见并说明分歧|把更自信的说法当作事实|等两人达成一致再报告|应将观察结果与目击者的推测分开。"
    ],
    hand: [
      "Бригада принимает пострадавших. Как кратко передать картину?|Обстоятельства, изменения состояния, помощь и время действий|Только последнее наблюдение|Только перечень использованных материалов|Динамика и уже выполненные действия помогают продолжить помощь.",
      "The crew takes over. What belongs in a concise handover?|Events, changes in condition, care and timing|Only the last observation|Only a list of supplies used|The timeline and actions already taken help the next team continue care.",
      "救护人员接手。简短交接应包括什么？|经过、病情变化、措施和时间|仅最后一次观察|仅使用的物品清单|病情变化和已采取的措施有助于继续救助。"
    ],
    relay: [
      "Напарник сменяет вас на месте. Как убедиться, что он понял срочное поручение?|Попросить повторить поручение и подтвердить выполнение|Положиться на то, что он слышал общий разговор|Оставить записку среди вещей|Подтверждение помогает заметить пропущенное или неверно понятое поручение.",
      "A teammate is taking over. How do you check that an urgent task is understood?|Ask them to repeat it and confirm completion|Assume they heard the group discussion|Leave a note among the supplies|Confirmation helps detect missed or misunderstood tasks.",
      "同伴接替你，如何确认对方理解紧急任务？|请对方复述并在完成后确认|默认对方听过大家的讨论|在物品中留张纸条|复述和确认有助于发现遗漏或误解。"
    ],
    watch: [
      "Теперь место безопасно, срочные меры выполнены, дыхание нормальное. Что отслеживать до передачи?|Сознание, дыхание, кровообращение и наружное кровотечение|Только цвет кожи|Ограничиться первой проверкой|Состояние может измениться даже после улучшения.",
      "The scene is now safe, urgent care is complete and breathing is normal. What do you monitor until handover?|Responsiveness, breathing, circulation and external bleeding|Skin colour alone|Rely on the initial check|The condition can change even after improvement.",
      "现场已安全，紧急措施已完成，呼吸正常。交接前监测什么？|意识、呼吸、循环和外出血|仅肤色|仅以首次检查为准|即使好转，情况仍可能变化。"
    ],
    support: [
      "После стабилизации человек в сознании и боится, что его оставят одного.|Объяснить, кто рядом и что происходит, продолжать наблюдение|Гарантировать отсутствие осложнений|Перестать отвечать, чтобы не волновать|Спокойное объяснение даёт опору без необоснованных обещаний.",
      "After stabilisation the person is alert and afraid of being left alone.|Explain who is there and what is happening while monitoring|Guarantee there will be no complications|Stop responding to avoid distress|Calm explanations offer support without unfounded promises.",
      "情况稳定后，伤员意识清醒，担心被独自留下。|解释谁在身边和当前情况，继续观察|保证不会出现并发症|为免其担心而不再回应|平静的说明能提供支持，避免不切实际的承诺。"
    ],
    wound: [
      "В безопасной зоне заметили ещё одну сильно кровоточащую рану предплечья без инородных тел. Прямое давление возможно. Что сделать сразу?|Защитив руки, прижать рану|Сначала промывать рану|Сначала измерить длину раны|При доступной ране прямое давление позволяет немедленно начать остановку кровотечения.",
      "In the safe area another forearm wound is bleeding heavily. There is no embedded object and pressure is possible. What comes first?|Protect your hands and apply direct pressure|Wash the wound first|Measure its length first|Direct pressure on an accessible wound starts bleeding control immediately.",
      "安全区内又发现一处前臂伤口大量出血，无异物，可以直接压迫。先做什么？|防护双手并直接压迫伤口|先冲洗伤口|先测量长度|可直接压迫的伤口应立即压迫止血。"
    ],
    arm: [
      "После устранения угроз жизни выявлена болезненная травма предплечья. Человек согласен на помощь.|Обеспечить неподвижность руки в имеющемся положении|Проверить подвижность сильным сгибанием|Выпрямить руку через боль|Обездвиживание уменьшает риск дополнительной травмы.",
      "After immediate threats are managed, a painful forearm injury is found. The person accepts help.|Support the arm in its current position and keep it still|Test movement by bending it firmly|Straighten it despite pain|Immobilisation reduces the risk of further injury.",
      "处理危及生命的问题后，发现前臂受伤疼痛，伤员同意接受帮助。|保持原位并固定手臂|用力弯曲检查活动度|忍痛拉直手臂|固定有助于避免进一步损伤。"
    ],
    aed: [
      "Команда продолжает СЛР. АНД начал анализ ритма. Что сказать окружающим?|Отойти и не касаться человека до команды прибора|Удерживать руки человека|Продолжать компрессии во время анализа|При анализе ритма исключают контакт и следуют подсказкам АНД.",
      "CPR is in progress. The AED starts analysing the rhythm. What do you tell the team?|Stand clear and wait for the AED prompt before touching|Hold the person’s arms|Continue compressions during analysis|Keep clear during analysis and follow AED prompts.",
      "团队正在心肺复苏，自动体外除颤器开始分析心律。如何提醒大家？|离开伤员，按设备提示操作|扶住伤员的手臂|分析时继续按压|分析时避免接触伤员，并遵循设备提示。"
    ],
    seizure: [
      "У очевидца начались судороги с потерей сознания, голова рядом с твёрдым краем. Место безопасно.|Защитить голову, не сдерживая судороги, поручить вызов помощи|Силой удерживать конечности|Вставить твёрдый предмет между зубами|Предупредите травму головы. После приступа проверьте дыхание и обеспечьте проходимость дыхательных путей.",
      "A witness loses consciousness and has a seizure near a hard edge. The area is safe.|Protect the head without restraint and have someone call for help|Force the limbs still|Put a hard object between the teeth|Prevent head injury. After the seizure, check breathing and maintain the airway.",
      "一名目击者失去意识并抽搐，头靠近硬物边缘，现场安全。|保护头部，不强行约束，安排呼救|用力按住四肢|在牙齿间放入硬物|防止头部受伤。发作后检查呼吸并保持气道通畅。"
    ]
  };
  const labels = [
    ["Связь с диспетчером", "Dispatch call", "联系调度员"],
    ["Обстановка меняется", "Changing conditions", "现场变化"],
    ["Контроль состояния", "Reassessment", "再次评估"],
    ["Работа в команде", "Team response", "团队协作"],
    ["Второй пострадавший", "Another casualty", "新增伤员"]
  ];
  const exclude = new Set([2,4,8,10,26,28,43,51,52,86,87,88,89]);
  function expand(bank, lang) {
    const l = ["ru","en","zh"].indexOf(lang);
    const items = bank.items.slice();
    const anchors = items.filter(s=>/^s\d{3}$/.test(s.id) && !exclude.has(+s.id.slice(1)))
      .sort((a,b)=>a.id.localeCompare(b.id));
    const sources = ["Учебная ситуация по мотивам приложения 2 к Порядку № 220н",
      "Training exercise based on Order 220n, Annex 2","基于第220n号令流程附件2的训练情景"];
    let serial = 0;
    for (const [variant, label] of labels.entries()) {
      anchors.forEach((base, i)=>{
        if (variant===4 && i%2) return;
        const id = "r"+String(++serial).padStart(3,"0");
        const number = +base.id.slice(1);
        const clinical = base.topic==="cpr" ? "aed" :
          base.topic==="trauma" && ![69,70,74].includes(number) ? "arm" :
          base.topic==="bleed" && number!==31 ? "wound" : "watch";
        const focus=number===38?"trauma":base.topic;
        const routes = [
          [focus,i%3?"contact":"access"],
          [i%2?"danger":"crowd",i%2?"access":"relay","hand"],
          [clinical,clinical==="watch"?"support":"time","hand"],
          [i%2?"relay":"witness", i%3?"crowd":"danger",i%2?"facts":focus,"hand"],
          ["count","seizure","relay","hand"]
        ];
        const steps = ["start",...routes[variant]];
        const first = base.scenes[base.start];
        const scenes = {};
        steps.forEach((step,j)=>{
          if (!j) {
            scenes.start = {...first};
            first.choices.forEach(c=>{scenes[c.next]={...base.scenes[c.next],continues:steps[1]};});
            return;
          }
          const [caption,right,wrong,other,why] = cases[step][l].split("|");
          const choices = [right,wrong,other].map((text,index)=>{
            const next = step+"-"+index;
            const correct = !index;
            scenes[next]={end:true,verdict:correct,continues:steps[j+1],media:first.media,
              caption:correct ? ["Верно","Correct","正确"][l] : ["Нужно другое решение","Reconsider this choice","请重新考虑"][l]};
            return {text,correct,next,source:sources[l],comment:why};
          });
          scenes[step]={caption,choices,media:first.media};
        });
        items.push({...base,id,baseId:base.id,steps,scenes,
          title:base.title+" · "+label[l],level:steps.length===5?3:Math.max(base.level,steps.length-2),
          description:base.description+" "+scenes[steps[1]].caption});
      });
    }
    return {...bank,items};
  }
  // Deal a case per topic before taking another. Prefer different opening scenes.
  function sample(pool, topics, size, shuffle) {
    const order = shuffle(topics.length?topics:[...new Set(pool.map(s=>s.topic))]);
    const buckets = order.map(t=>shuffle(pool.filter(s=>s.topic===t)));
    const chosen = [], used = new Set();
    while (chosen.length<size && buckets.some(b=>b.length)) {
      for (const bucket of buckets) {
        if (!bucket.length || chosen.length>=size) continue;
        const idx = bucket.findIndex(s=>!used.has(s.baseId||s.id));
        const [item] = bucket.splice(Math.max(0,idx),1);
        used.add(item.baseId||item.id);
        chosen.push(item);
      }
    }
    return chosen;
  }
  root.PP_ROUTES={expand,sample};
})(globalThis);

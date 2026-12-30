# ruff: noqa: E501 (whole comments on one line are easier to edit)
"""Example comments for the fictional sample businesses, which exist in development only.

They are never stored as reviews: a review needs a real customer and a completed visit.
The page says that they are examples.
"""

from datetime import timedelta

from django.utils import timezone

# English service name: (rating, text, answer of the business). Written as customers write, in their own language.
COMMENTS = {
    "Haircut": [
        (5, "Sochim yupqa, usta buni darrov hisobga oldi. Uchlarini tekisladi, hajm qoʻshildi. Uyda oʻzim tarasam ham shakli buzilmayapti.", ""),
        (5, "Просила каре чуть ниже подбородка, получилось ровно как на фото. Мастер сначала показала длину на одной пряди и только потом стригла.", ""),
        (4, "Стрижкой довольна, но ждать пришлось минут пятнадцать, хотя записывалась заранее.", "Извините за ожидание. Теперь оставляем больше времени между записями."),
        (5, "Qizim bilan birga keldik, ikkalamizning ham sochimizni oldilar. Usta bolalar bilan sabrli ekan.", ""),
        (4, "Natija yaxshi, faqat men aytgandan ikki santimetr koʻproq olindi. Keyingi safar uzunligini oldindan koʻrsatib qoʻyaman.", ""),
        (5, "После домашнего осветления волосы были сильно испорчены. Убрали сухую длину, форму сохранили, лишнего не навязывали.", ""),
        (5, "Narxi oldindan aytilgandek boʻldi, qoʻshimcha pul soʻrashmadi. Soch yuvish ham narxga kirarkan.", ""),
        (3, "Стрижка нормальная, но объяснять пришлось два раза. Лучше сразу приносить фото.", "Спасибо, что написали. Приходите в течение недели, поправим форму бесплатно."),
    ],
    "Men's haircut": [
        (5, "Yon tomonlarini fade qildirdim, oʻtish joylari juda tekis chiqdi. Ikki haftadan keyin ham shakli saqlanib turibdi.", ""),
        (5, "Хожу сюда третий месяц. Мастер помнит, какую насадку берёт на виски, объяснять каждый раз не нужно.", ""),
        (4, "Usta zoʻr, lekin shanba kuni odam koʻp ekan. Ish kunlari kelgan maʼqul.", "Rahmat! Shanba kuni ertalab soat 11 gacha odam kamroq boʻladi."),
        (5, "Привёл сына перед школой, шесть лет, не любит стричься. Спокойно посидел, управились за двадцать минут.", ""),
        (5, "Asboblarni koʻz oldimda tozalab, yangi yoqa qogʻozi qoʻyishdi. Mayda narsa, lekin eʼtibor seziladi.", ""),
        (4, "Стригут аккуратно, машинкой и ножницами. Музыка громковата, разговаривать неудобно.", ""),
        (5, "Toʻydan bir kun oldin keldim. Yuz shaklimga qarab maslahat berishdi, natija hammaga yoqdi.", ""),
        (3, "Подстригли неплохо, но затылок дома пришлось подравнивать самому.", "Нам жаль. Заходите без записи, мастер поправит бесплатно."),
        (5, "Bosh terim sezgir, usta mashinkani ehtiyot bilan ishlatdi. Qizarish ham, qichishish ham boʻlmadi.", ""),
    ],
    "Beard trim": [
        (5, "Soqolim bir tomoni siyrakroq oʻsadi. Usta shunga qarab chizdi, endi ikki tomoni bir xil koʻrinadi.", ""),
        (5, "Контур бороды сделали опасной бритвой, линия чёткая. В конце масло, раздражения не было.", ""),
        (4, "Yaxshi tekislashdi, faqat moʻylovini biroz qisqa olishdi.", ""),
        (5, "Хотел отрастить бороду, а не сбривать. Убрали только лишнее и объяснили, как расчёсывать дома.", ""),
        (4, "Tez va toza ish. Narxi ham maʼqul, faqat kutish joyi kichkina.", ""),
        (5, "Soch va soqolni birga qildirdim, bir soatga ham bormadi. Oʻtish joylari silliq.", ""),
    ],
    "Hot towel shave": [
        (5, "Горячее полотенце, пена, бритва, потом холодный компресс. Полчаса полного отдыха, кожа гладкая до следующего дня.", ""),
        (5, "Otamga sovgʻa qilib olib keldim. Juda mamnun boʻldilar, yoshligimdagi sartaroshxonaga oʻxshaydi, dedilar.", ""),
        (4, "Бреют аккуратно, без порезов. Полотенце сначала было слишком горячим, но сразу заменили.", ""),
        (5, "Terim quruq, odatda qirindan keyin achishadi. Bu yerda krem surishdi, hech narsa boʻlmadi.", ""),
    ],
    "Hair coloring": [
        (5, "Делала окрашивание в тёплый каштан. Перед началом проверили прядь, цвет лёг ровно, седина закрыта полностью.", ""),
        (5, "Uch oydan beri rangi oʻchgani yoʻq. Usta qaysi shampun ishlatishni ham yozib berdi.", ""),
        (4, "Цвет красивый, но заняло почти на час дольше, чем обещали. Планируйте полдня.", "Спасибо за отзыв. На длинные волосы теперь сразу записываем с запасом."),
        (5, "Oldingi salondan sarigʻish rang qolgan edi. Bir kelishda tuzatib berishdi, sochim ham kuymadi.", ""),
        (4, "Rang aynan xohlaganimdek chiqdi. Faqat boʻyoq hidi kuchliroq edi, deraza ochib qoʻyishdi.", ""),
    ],
    "Styling": [
        (5, "Укладка на выпускной продержалась до утра, хотя было жарко. Лака почти не чувствовалось.", ""),
        (5, "Nikohga taklif qilingan edim, toʻlqinsimon turmak qilib berishdi. Kechgacha buzilmadi.", ""),
        (4, "Уложили красиво, но объём к вечеру немного спал. На тонких волосах это ожидаемо.", ""),
        (5, "Ertalab soat toʻqqizda qabul qilishdi, ishga ham ulgurdim. Qirq daqiqada tayyor.", ""),
        (5, "Принесла фото, мастер честно сказала, что для моей длины лучше другой вариант. Вышло удачнее, чем на картинке.", ""),
    ],
    "Manicure": [
        (5, "Записалась в обед, приняли минута в минуту. Через час вернулась на работу с аккуратными руками.", ""),
        (4, "Shakli va rangi chiroyli. Usta kamgap ekan, menga aynan shunisi yoqdi.", ""),
        (5, "Аппаратный маникюр, без распила кожи. Покрытие базой укрепило ногти, стали меньше слоиться.", ""),
        (5, "Кутикулу обработали чисто, ни одного пореза. Инструменты достали из запечатанного пакета при мне.", ""),
        (5, "Tirnoqlarim tez sinadi. Shaklini kaltaroq qilib berishdi, ikki haftadan beri bittasi ham singani yoʻq.", ""),
        (4, "Yaxshi manikyur, usta xushmuomala. Ranglar tanlovi koʻproq boʻlsa zoʻr boʻlardi.", "Rahmat! Shu oy yangi ranglar keladi."),
        (5, "Пришла с обкусанными ногтями и стеснялась. Никаких замечаний, привели руки в порядок и посоветовали масло.", ""),
        (4, "Сделали аккуратно и вовремя. Кресло для клиента не очень удобное.", ""),
        (5, "Onam bilan keldik, ikkalamizni bir vaqtda qabul qilishdi. Toza va tinch joy.", ""),
    ],
    "Pedicure": [
        (5, "После лета пятки были в ужасном состоянии. Обработали без лезвия, кожа мягкая уже вторую неделю.", ""),
        (5, "Oyoq vannasi, skrab, keyin massaj. Shoshilmay, sifatli qilishdi.", ""),
        (4, "Педикюр хороший, но покрытие пришлось сушить дольше, чем думала.", ""),
        (5, "Oʻsib kirgan tirnogʻim bor edi, usta juda ehtiyot boʻldi. Ogʻriq sezmadim.", ""),
    ],
    "Gel polish": [
        (5, "Покрытие носила три с половиной недели, ни одного скола. Снимали аккуратно, ногти не истончились.", ""),
        (5, "Suzani naqshiga oʻxshash dizayn soʻradim, qoʻlda chizib berishdi. Hamma qayerda qildirganimni soʻrayapti.", ""),
        (4, "Rangi chiroyli, lekin bitta tirnoqda uch hafta oʻtmay koʻchdi.", "Uzr soʻraymiz. Keling, oʻsha tirnoqni bepul tuzatib beramiz."),
        (5, "Выбирала цвет минут двадцать, никто не торопил. Френч получился тонкий и ровный.", ""),
        (4, "Ish toza, natija menga yoqdi. Yozilish uchun uch kun kutdim.", ""),
    ],
    "Evening makeup": [
        (5, "Fotiha toʻyimga qildirdim. Yuzim ogʻirlashmadi, suratlarda juda tabiiy chiqdi.", ""),
        (5, "Макияж пережил жару, слёзы и танцы. Тон подобрали точно под шею, границы не видно.", ""),
        (4, "Koʻz makiyaji ajoyib. Lab rangi men uchun biroz toʻq edi, soʻraganimda darrov almashtirishdi.", ""),
        (5, "У меня чувствительная кожа. Сначала спросили про аллергию, взяли средства без отдушек, всё прошло спокойно.", ""),
        (5, "Ertalab yettida kelishimga rozi boʻlishdi. Bir soat-u oʻn besh daqiqada tayyor boʻldim.", ""),
        (4, "Сделали красиво, но я просила чуть легче. После пробного макияжа было бы проще договориться.", "Спасибо! Перед важным днём советуем пробный макияж, запишем вас в удобное время."),
    ],
    "Brow shaping": [
        (5, "Не стали делать модную широкую бровь, а подобрали форму под лицо. Лишнего не выщипали.", ""),
        (5, "Ip bilan terishdi, ogʻriq deyarli boʻlmadi. Ikki tomoni bir xil.", ""),
        (4, "Shakli yaxshi, lekin terim bir soatcha qizarib turdi. Tadbirdan bir kun oldin kelgan maʼqul.", ""),
        (5, "Восстанавливаю брови после неудачной коррекции. Мастер расписала, когда приходить, и отговорила от лишних процедур.", ""),
        (5, "Yigirma daqiqada tayyor, narxi ham oʻzi yozilgandek.", ""),
    ],
    "Lash extensions": [
        (5, "Классика, два часа, я почти уснула. Ресницы лёгкие, через три недели осталось больше половины.", ""),
        (5, "Koʻzim yoshlanadi deb qoʻrqqandim, hech narsa boʻlmadi. Yelimini oldin qoʻlimda sinab koʻrishdi.", ""),
        (4, "Эффект естественный. На одном глазу пара ресниц отклеилась в первую неделю, поправили бесплатно.", ""),
        (5, "Koʻzoynak taqaman, uzunligini shunga moslab berishdi. Oynaga tegmayapti.", ""),
        (4, "Juda chiroyli chiqdi, faqat ikki soat yotish biroz charchatdi.", ""),
    ],
    "Facial treatment": [
        (5, "Avval terimni koʻrib, savollar berishdi, keyin parvarish tanlashdi. Yuzim yengil va toza boʻldi.", ""),
        (5, "Чистка без боли и без красных пятен. На следующий день спокойно пошла на работу.", ""),
        (4, "Уход понравился. Потом предложили купить крем, но, когда отказалась, не настаивали.", ""),
        (5, "Husnbuzarlar uchun uch marta keldim. Toʻliq ketmadi, lekin ancha kamaydi, buni oldindan ochiq aytishgandi.", ""),
        (4, "Massaj qismi juda yoqdi. Xona biroz salqin edi, adyol berishdi.", ""),
    ],
    "Peeling": [
        (5, "Сделала поверхностный пилинг. Предупредили о шелушении, на третий день всё прошло, тон стал ровнее.", ""),
        (4, "Natija bor, lekin ikki kun quyoshga chiqmaslik kerak ekan. Buni yozilishdan oldin bilsam yaxshi edi.", "Toʻgʻri aytdingiz. Endi bu haqda yozilish vaqtida ogohlantiramiz."),
        (5, "Врач отказалась делать пилинг летом и перенесла на осень. Такая честность дорогого стоит.", ""),
        (5, "Terim quruq, shunga mos yumshoq turini tanlashdi. Achishish bir necha daqiqada oʻtdi.", ""),
    ],
    "Full body massage": [
        (5, "Мужу подарила сеанс на день рождения, теперь ходит сам раз в две недели.", ""),
        (5, "Massajdan oldin qon bosimim va kasalliklarim haqida soʻrashdi. Bunday eʼtibor ishonch beradi.", ""),
        (4, "Usta tajribali. Faqat manzilni topish qiyinroq boʻldi, kirish hovli tomondan ekan.", "Rahmat! Kirish joyiga belgi oʻrnatamiz."),
        (5, "После родов долго болела поясница. Работали мягко, спрашивали про самочувствие, вышла другим человеком.", ""),
        (5, "Спросили, где болит и какое давление комфортно. После часа массажа плечи наконец отпустило.", ""),
        (5, "Kun boʻyi haydovchilik qilaman, belim qotib qolardi. Uch marta kelganimdan keyin ancha yengil.", ""),
        (4, "Массаж отличный, но из коридора были слышны голоса.", "Спасибо, что сказали. Попросили сотрудников говорить тише."),
        (5, "Came here after two days of walking around the city. Firm pressure, clean sheets, and they checked twice that it was not too much.", ""),
        (4, "Yaxshi dam oldim. Moy hidi menga biroz kuchli tuyuldi, hidsizi ham bor ekan.", ""),
        (5, "Xona issiq, musiqa past. Bir soat toʻliq bir soat boʻldi, vaqtdan urib qolishmadi.", ""),
    ],
    "Back massage": [
        (5, "Orqamda tugun bor edi, usta oʻsha joyga koʻproq vaqt ajratdi. Uyda ham davom ettirish uchun mashq koʻrsatdi.", ""),
        (4, "Помогло, но сразу после сеанса спина немного болела. Предупредили, что это пройдёт за день, так и вышло.", ""),
        (5, "Пришла после долгой дороги. Тёплое масло, спокойный мастер, никаких лишних разговоров.", ""),
        (5, "Kompyuterda ishlayman, boʻynim doim ogʻrirdi. Oʻttiz daqiqa yetarli boʻldi.", ""),
        (5, "Полчаса в обеденный перерыв, и снова можно работать. Показали два упражнения для шеи.", ""),
        (4, "Спину размяли хорошо, хотя хотелось бы подольше. В следующий раз возьму полный час.", ""),
        (5, "Bosimni soʻrab-soʻrab qilishdi. Ertasiga ogʻriq qolmadi.", ""),
    ],
    "Hammam": [
        (5, "Настоящий горячий мрамор и пилинг рукавицей. Кожа как новая, потом подают чай.", ""),
        (5, "Dugonalarim bilan keldik. Toza, sochiqlar yangi, hech kim shoshirmadi.", ""),
        (5, "My first hammam. The attendant explained every step and the scrub was worth it. Bring your own flip-flops.", ""),
        (4, "Всё понравилось, но в выходные многолюдно. Лучше записываться на утро буднего дня.", ""),
        (4, "Bugʻi yaxshi, lekin yechinish xonasi torroq ekan.", "Fikringiz uchun rahmat. Shkaflarni qayta joylashtiryapmiz."),
    ],
    "Body wrap": [
        (5, "Обёртывание с глиной, тепло и спокойно. Кожа мягкая несколько дней.", ""),
        (4, "Yoqimli muolaja, faqat bir soat qimirlamay yotish qiyinroq.", ""),
        (5, "Честно сказали, что это уход за кожей, а не похудение. Пришла за отдыхом и получила его.", ""),
        (5, "Hammomdan keyin qildirdim, ikkalasi birga juda mos keladi.", ""),
    ],
    "Consultation": [
        (5, "Shifokor yarim soat vaqt ajratdi, hamma savolimga javob berdi. Keraksiz muolaja taklif qilmadi.", ""),
        (5, "Расписали план ухода на три месяца с ценами. Можно спокойно подумать дома, никто не давит.", ""),
        (4, "Консультация полезная, но начали на десять минут позже.", ""),
        (5, "Avvalgi tahlillarimni ham koʻrib chiqishdi. Nima uchun aynan shu parvarish kerakligini tushuntirishdi.", ""),
    ],
}
WOMEN = ["Malika K.", "Анна П.", "Dilnoza R.", "Nigora S.", "Елена В.", "Shahnoza T.", "Гульнара А.", "Zilola M.",
         "Kamola Y.", "Ольга Н.", "Sevara I.", "Madina X.", "Регина Ш.", "Feruza B.", "Nargiza O.", "Мария Л."]
MEN = ["Jasur T.", "Тимур А.", "Bekzod R.", "Sardor M.", "Дмитрий К.", "Otabek N.", "Рустам И.", "Shoxrux Y.",
       "Aziz H.", "Алексей С.", "Davron U."]


def sample_reviews(business) -> list[dict]:
    """The same three to six comments each time, about services this business offers. Newest first."""
    seed = sum(map(ord, business.slug))
    is_barber = business.category.slug == "barber"
    names = MEN if is_barber else WOMEN
    services = list(business.services.all())
    chosen = []
    for i in range(3 + seed % 4):
        service = services[i % len(services)]
        key = "Men's haircut" if is_barber and service.name_en == "Haircut" else service.name_en
        pool = COMMENTS[key]
        chosen.append((service, *pool[(seed + i // len(services)) % len(pool)]))
    age = timezone.now() - business.published_at
    step = min(age / (len(chosen) + 1), timedelta(days=17))
    return [
        {
            "id": i, "author": names[(seed + i * 3) % len(names)], "rating": rating, "text": text, "reply": reply,
            "service_names": {"uz": service.name_uz, "ru": service.name_ru, "en": service.name_en},
            "created_at": business.published_at + step * i,
        }
        for i, (service, rating, text, reply) in reversed(list(enumerate(chosen, 1)))
    ]

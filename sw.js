/* Офлайн-кэш сайта. Работает только по http(s), в APK не регистрируется. */
var CACHE = "pp-v12.4";

var CORE = [
  "./",
  "./index.html",
  "./intro/index.html",
  "./intro/motion.js",
  "./intro/motion.css",
  "./intro/gallery.css",
  "./intro/gallery.js",
  "./js/site-trust.js",
  "./css/site-trust.css",
  "./npa.html",
  "./alg.html",
  "./method.html",
  "./tests.html",
  "./scenarios.html",
  "./tools.html",
  "./search.html",
  "./guide.html",
  "./glossary.html",
  "./reference.html",
  "./special-conditions.html",
  "./international.html",
  "./js/special-conditions.js",
  "./js/international.js",
  "./js/knowledge-locale.js",
  "./data/special-conditions.json",
  "./data/international-sources.json",
  "./en/data/special-conditions.json",
  "./en/data/international-sources.json",
  "./zh/data/special-conditions.json",
  "./zh/data/international-sources.json",
  "./faq.html",
  "./teachers.html",
  "./learner.html",
  "./feedback.html",
  "./about.html",
  "./progress.html",
  "./css/main.css",
  "./css/atlas.css",
  "./css/controls.css",
  "./css/fonts/serif-700.woff2",
  "./css/fonts/text-400.woff2",
  "./css/fonts/text-700.woff2",
  "./css/v2.css",
  "./css/v2-home.css",
  "./css/v2-content.css",
  "./css/v2-mobile.css",
  "./css/v3.css",
  "./css/v4.css",
  "./css/mobile.css",
  "./js/i18n.js",
  "./js/settings.js",
  "./js/effects.js",
  "./js/common.js",
  "./js/ui.js",
  "./js/extras.js",
  "./js/alg.js",
  "./js/alg-static-locale.js",
  "./js/faq.js",
  "./js/feedback.js",
  "./js/glossary.js",
  "./js/reference.js",
  "./js/method.js",
  "./js/npa.js",
  "./js/progress-page.js",
  "./js/scenarios.js",
  "./js/scenario-lab.js",
  "./js/scenario-keys.js",
  "./js/scenario-routes.js",
  "./css/scenario-lab.css",
  "./scenarios/atlas/real1-small.webp",
  "./scenarios/atlas/real1.webp",
  "./scenarios/atlas/real10-small.webp",
  "./scenarios/atlas/real10.webp",
  "./scenarios/atlas/real11-small.webp",
  "./scenarios/atlas/real11.webp",
  "./scenarios/atlas/real2-small.webp",
  "./scenarios/atlas/real2.webp",
  "./scenarios/atlas/real3-small.webp",
  "./scenarios/atlas/real3.webp",
  "./scenarios/atlas/real4-small.webp",
  "./scenarios/atlas/real4.webp",
  "./scenarios/atlas/real5-small.webp",
  "./scenarios/atlas/real5.webp",
  "./scenarios/atlas/real6-small.webp",
  "./scenarios/atlas/real6.webp",
  "./scenarios/atlas/real7-small.webp",
  "./scenarios/atlas/real7.webp",
  "./scenarios/atlas/real8-small.webp",
  "./scenarios/atlas/real8.webp",
  "./scenarios/atlas/real9-small.webp",
  "./scenarios/atlas/real9.webp",
  "./js/custom-assessment-core.js",
  "./js/custom-assessment-learner.js",
  "./js/custom-assessment-teacher.js",
  "./js/learner-history.js",
  "./js/learner.js",
  "./js/search.js",
  "./js/teachers.js",
  "./js/lesson-builder.js",
  "./js/question-bank.js",
  "./docs/medical-content-versioning.md",
  "./docs/adaptive-learning-methodology.md",
  "./js/incident-builder.js",
  "./js/classroom-core.js",
  "./js/classroom.js",
  "./js/classroom-analytics.js",
  "./js/classroom-live.js",
  "./js/classroom-teams.js",
  "./js/classroom-export.js",
  "./js/diagnostic-pair-core.js",
  "./js/tests.js",
  "./css/tests.css",
  "./js/tools.js",
  "./js/i18n-zh.json",
  "./js/progress.js",
  "./js/adaptive-learning.js",
  "./js/pwa.js",
  "./data/npa-list.json",
  "./data/algorithm.json",
  "./data/method-index.json",
  "./data/medical-review.json",
  "./data/reference-release.json",
  "./data/glossary.json",
  "./data/faq.json",
  "./data/npa-220n.json",
  "./data/npa-323.json",
  "./data/npa-police.json",
  "./data/method/m01-pravovye-osnovy.json",
  "./data/method/m02-osmotr-obstanovki.json",
  "./data/method/m03-krovotecheniya.json",
  "./data/method/m04-slr.json",
  "./data/method/m05-and.json",
  "./data/method/m06-ustoychivoe-polozhenie.json",
  "./data/method/m07-inorodnoe-telo.json",
  "./data/method/m08-ozhogi.json",
  "./data/method/m09-pereohlazhdenie.json",
  "./data/method/m10-otravleniya.json",
  "./data/method/m11-travmy.json",
  "./data/method/m12-sudorogi.json",
  "./data/method/m13-psihologicheskaya-podderzhka.json",
  "./data/method/m14-polozhenie-tela.json",
  "./tests/index.json",
  "./tests/topic-01.json",
  "./tests/topic-02.json",
  "./tests/topic-03.json",
  "./tests/topic-04.json",
  "./tests/topic-05.json",
  "./tests/topic-06.json",
  "./tests/topic-07.json",
  "./tests/topic-08.json",
  "./tests/topic-09.json",
  "./tests/topic-10.json",
  "./tests/topic-11.json",
  "./tests/topic-12.json",
  "./tests/topic-13.json",
  "./tests/topic-14.json",
  "./tests/topic-15.json",
  "./tests/topic-16.json",
  "./scenarios/index.json",
  "./scenarios/bank.json",
  "./scenarios/lesson-topics.json",
  "./scenarios/media/s001-intro.svg",
  "./scenarios/media/s002-intro.svg",
  "./scenarios/media/s003-intro.svg",
  "./scenarios/media/s004-intro.svg",
  "./scenarios/media/s005-intro.svg",
  "./scenarios/media/s006-intro.svg",
  "./scenarios/media/s007-intro.svg",
  "./scenarios/media/s008-intro.svg",
  "./scenarios/media/s009-intro.svg",
  "./scenarios/media/s010-intro.svg",
  "./scenarios/media/s011-intro.svg",
  "./scenarios/media/s012-intro.svg",
  "./scenarios/media/s013-intro.svg",
  "./scenarios/media/s014-intro.svg",
  "./scenarios/media/s015-intro.svg",
  "./scenarios/media/s016-intro.svg",
  "./scenarios/media/s017-intro.svg",
  "./scenarios/media/s018-intro.svg",
  "./scenarios/media/s019-intro.svg",
  "./scenarios/media/s020-intro.svg",
  "./scenarios/media/s021-intro.svg",
  "./scenarios/media/s022-intro.svg",
  "./scenarios/media/s023-intro.svg",
  "./scenarios/media/s024-intro.svg",
  "./scenarios/media/s025-intro.svg",
  "./scenarios/media/s026-intro.svg",
  "./scenarios/media/s027-intro.svg",
  "./scenarios/media/s028-intro.svg",
  "./scenarios/media/s029-intro.svg",
  "./scenarios/media/s030-intro.svg",
  "./scenarios/media/s031-intro.svg",
  "./scenarios/media/s032-intro.svg",
  "./scenarios/media/s033-intro.svg",
  "./scenarios/media/s034-intro.svg",
  "./scenarios/media/s035-intro.svg",
  "./scenarios/media/s036-intro.svg",
  "./scenarios/media/s037-intro.svg",
  "./scenarios/media/s038-intro.svg",
  "./scenarios/media/s039-intro.svg",
  "./scenarios/media/s040-intro.svg",
  "./scenarios/media/s041-intro.svg",
  "./scenarios/media/s042-intro.svg",
  "./scenarios/media/s043-intro.svg",
  "./scenarios/media/s044-intro.svg",
  "./scenarios/media/s045-intro.svg",
  "./scenarios/media/s046-intro.svg",
  "./scenarios/media/s047-intro.svg",
  "./scenarios/media/s048-intro.svg",
  "./scenarios/media/s049-intro.svg",
  "./scenarios/media/s050-intro.svg",
  "./scenarios/media/s051-intro.svg",
  "./scenarios/media/s052-intro.svg",
  "./scenarios/media/s053-intro.svg",
  "./scenarios/media/s054-intro.svg",
  "./scenarios/media/s055-intro.svg",
  "./scenarios/media/s056-intro.svg",
  "./scenarios/media/s057-intro.svg",
  "./scenarios/media/s058-intro.svg",
  "./scenarios/media/s059-intro.svg",
  "./scenarios/media/s060-intro.svg",
  "./scenarios/media/s061-intro.svg",
  "./scenarios/media/s062-intro.svg",
  "./scenarios/media/s063-intro.svg",
  "./scenarios/media/s064-intro.svg",
  "./scenarios/media/s065-intro.svg",
  "./scenarios/media/s066-intro.svg",
  "./scenarios/media/s067-intro.svg",
  "./scenarios/media/s068-intro.svg",
  "./scenarios/media/s069-intro.svg",
  "./scenarios/media/s070-intro.svg",
  "./scenarios/media/s071-intro.svg",
  "./scenarios/media/s072-intro.svg",
  "./scenarios/media/s073-intro.svg",
  "./scenarios/media/s074-intro.svg",
  "./scenarios/media/s075-intro.svg",
  "./scenarios/media/s076-intro.svg",
  "./scenarios/media/s077-intro.svg",
  "./scenarios/media/s078-intro.svg",
  "./scenarios/media/s079-intro.svg",
  "./scenarios/media/s080-intro.svg",
  "./scenarios/media/s081-intro.svg",
  "./scenarios/media/s082-intro.svg",
  "./scenarios/media/s083-intro.svg",
  "./scenarios/media/s084-intro.svg",
  "./scenarios/media/s085-intro.svg",
  "./scenarios/media/s086-intro.svg",
  "./scenarios/media/s087-intro.svg",
  "./scenarios/media/s088-intro.svg",
  "./scenarios/media/s089-intro.svg",
  "./scenarios/media/s090-intro.svg",
  "./scenarios/media/s091-intro.svg",
  "./scenarios/media/s092-intro.svg",
  "./scenarios/media/s093-intro.svg",
  "./scenarios/media/s094-intro.svg",
  "./scenarios/media/s095-intro.svg",
  "./scenarios/media/s096-intro.svg",
  "./scenarios/media/s097-intro.svg",
  "./scenarios/media/s098-intro.svg",
  "./scenarios/media/s099-intro.svg",
  "./scenarios/media/s100-intro.svg",
  "./scenarios/media/k01-cover.svg",
  "./scenarios/media/k01-e1-o1.svg",
  "./scenarios/media/k01-e1-o2.svg",
  "./scenarios/media/k01-e1-o3.svg",
  "./scenarios/media/k01-e1.svg",
  "./scenarios/media/k01-e2-o1.svg",
  "./scenarios/media/k01-e2-o2.svg",
  "./scenarios/media/k01-e2-o3.svg",
  "./scenarios/media/k01-e2.svg",
  "./scenarios/media/k01-e3-o1.svg",
  "./scenarios/media/k01-e3-o2.svg",
  "./scenarios/media/k01-e3-o3.svg",
  "./scenarios/media/k01-e3.svg",
  "./scenarios/media/k01-e4-o1.svg",
  "./scenarios/media/k01-e4-o2.svg",
  "./scenarios/media/k01-e4-o3.svg",
  "./scenarios/media/k01-e4.svg",
  "./scenarios/media/k01-e5-o1.svg",
  "./scenarios/media/k01-e5-o2.svg",
  "./scenarios/media/k01-e5-o3.svg",
  "./scenarios/media/k01-e5.svg",
  "./scenarios/media/k02-cover.svg",
  "./scenarios/media/k02-e1-o1.svg",
  "./scenarios/media/k02-e1-o2.svg",
  "./scenarios/media/k02-e1-o3.svg",
  "./scenarios/media/k02-e1.svg",
  "./scenarios/media/k02-e2-o1.svg",
  "./scenarios/media/k02-e2-o2.svg",
  "./scenarios/media/k02-e2-o3.svg",
  "./scenarios/media/k02-e2.svg",
  "./scenarios/media/k02-e3-o1.svg",
  "./scenarios/media/k02-e3-o2.svg",
  "./scenarios/media/k02-e3-o3.svg",
  "./scenarios/media/k02-e3.svg",
  "./scenarios/media/k02-e4-o1.svg",
  "./scenarios/media/k02-e4-o2.svg",
  "./scenarios/media/k02-e4-o3.svg",
  "./scenarios/media/k02-e4.svg",
  "./scenarios/media/k03-cover.svg",
  "./scenarios/media/k03-e1-o1.svg",
  "./scenarios/media/k03-e1-o2.svg",
  "./scenarios/media/k03-e1-o3.svg",
  "./scenarios/media/k03-e1.svg",
  "./scenarios/media/k03-e2-o1.svg",
  "./scenarios/media/k03-e2-o2.svg",
  "./scenarios/media/k03-e2-o3.svg",
  "./scenarios/media/k03-e2.svg",
  "./scenarios/media/k03-e3-o1.svg",
  "./scenarios/media/k03-e3-o2.svg",
  "./scenarios/media/k03-e3-o3.svg",
  "./scenarios/media/k03-e3.svg",
  "./scenarios/media/k04-cover.svg",
  "./scenarios/media/k04-e1-o1.svg",
  "./scenarios/media/k04-e1-o2.svg",
  "./scenarios/media/k04-e1-o3.svg",
  "./scenarios/media/k04-e1.svg",
  "./scenarios/media/k04-e2-o1.svg",
  "./scenarios/media/k04-e2-o2.svg",
  "./scenarios/media/k04-e2-o3.svg",
  "./scenarios/media/k04-e2.svg",
  "./scenarios/media/k04-e3-o1.svg",
  "./scenarios/media/k04-e3-o2.svg",
  "./scenarios/media/k04-e3-o3.svg",
  "./scenarios/media/k04-e3.svg",
  "./scenarios/media/k04-e4-o1.svg",
  "./scenarios/media/k04-e4-o2.svg",
  "./scenarios/media/k04-e4-o3.svg",
  "./scenarios/media/k04-e4.svg",
  "./scenarios/media/k05-cover.svg",
  "./scenarios/media/k05-e1-o1.svg",
  "./scenarios/media/k05-e1-o2.svg",
  "./scenarios/media/k05-e1-o3.svg",
  "./scenarios/media/k05-e1.svg",
  "./scenarios/media/k05-e2-o1.svg",
  "./scenarios/media/k05-e2-o2.svg",
  "./scenarios/media/k05-e2-o3.svg",
  "./scenarios/media/k05-e2.svg",
  "./scenarios/media/k05-e3-o1.svg",
  "./scenarios/media/k05-e3-o2.svg",
  "./scenarios/media/k05-e3-o3.svg",
  "./scenarios/media/k05-e3.svg",
  "./scenarios/media/k05-e4-o1.svg",
  "./scenarios/media/k05-e4-o2.svg",
  "./scenarios/media/k05-e4-o3.svg",
  "./scenarios/media/k05-e4.svg",
  "./scenarios/media/k06-cover.svg",
  "./scenarios/media/k06-e1-o1.svg",
  "./scenarios/media/k06-e1-o2.svg",
  "./scenarios/media/k06-e1-o3.svg",
  "./scenarios/media/k06-e1.svg",
  "./scenarios/media/k06-e2-o1.svg",
  "./scenarios/media/k06-e2-o2.svg",
  "./scenarios/media/k06-e2-o3.svg",
  "./scenarios/media/k06-e2.svg",
  "./scenarios/media/k06-e3-o1.svg",
  "./scenarios/media/k06-e3-o2.svg",
  "./scenarios/media/k06-e3-o3.svg",
  "./scenarios/media/k06-e3.svg",
  "./scenarios/media/k06-e4-o1.svg",
  "./scenarios/media/k06-e4-o2.svg",
  "./scenarios/media/k06-e4-o3.svg",
  "./scenarios/media/k06-e4.svg",
  "./scenarios/media/k06-e5-o1.svg",
  "./scenarios/media/k06-e5-o2.svg",
  "./scenarios/media/k06-e5-o3.svg",
  "./scenarios/media/k06-e5.svg",
  "./scenarios/media/k07-cover.svg",
  "./scenarios/media/k07-e1-o1.svg",
  "./scenarios/media/k07-e1-o2.svg",
  "./scenarios/media/k07-e1-o3.svg",
  "./scenarios/media/k07-e1.svg",
  "./scenarios/media/k07-e2-o1.svg",
  "./scenarios/media/k07-e2-o2.svg",
  "./scenarios/media/k07-e2-o3.svg",
  "./scenarios/media/k07-e2.svg",
  "./scenarios/media/k07-e3-o1.svg",
  "./scenarios/media/k07-e3-o2.svg",
  "./scenarios/media/k07-e3-o3.svg",
  "./scenarios/media/k07-e3.svg",
  "./scenarios/media/k08-cover.svg",
  "./scenarios/media/k08-e1-o1.svg",
  "./scenarios/media/k08-e1-o2.svg",
  "./scenarios/media/k08-e1-o3.svg",
  "./scenarios/media/k08-e1.svg",
  "./scenarios/media/k08-e2-o1.svg",
  "./scenarios/media/k08-e2-o2.svg",
  "./scenarios/media/k08-e2-o3.svg",
  "./scenarios/media/k08-e2.svg",
  "./scenarios/media/k08-e3-o1.svg",
  "./scenarios/media/k08-e3-o2.svg",
  "./scenarios/media/k08-e3-o3.svg",
  "./scenarios/media/k08-e3.svg",
  "./scenarios/media/k08-e4-o1.svg",
  "./scenarios/media/k08-e4-o2.svg",
  "./scenarios/media/k08-e4-o3.svg",
  "./scenarios/media/k08-e4.svg",
  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/icon-180.png",
  "./manifest.webmanifest",
  "./css/v5.css",
  "./css/v6.css",
  "./css/theme.css",
  "./css/adaptive-learning.css",
  "./css/classroom.css",
  "./css/teacher-page.css",
  "./css/learning-hub.css",
  "./css/workspaces.css",
  "./en/data/algorithm.json",
  "./en/data/faq.json",
  "./en/data/glossary.json",
  "./en/data/method-index.json",
  "./en/data/medical-review.json",
  "./en/data/method/m01-pravovye-osnovy.json",
  "./en/data/method/m02-osmotr-obstanovki.json",
  "./en/data/method/m03-krovotecheniya.json",
  "./en/data/method/m04-slr.json",
  "./en/data/method/m05-and.json",
  "./en/data/method/m06-ustoychivoe-polozhenie.json",
  "./en/data/method/m07-inorodnoe-telo.json",
  "./en/data/method/m08-ozhogi.json",
  "./en/data/method/m09-pereohlazhdenie.json",
  "./en/data/method/m10-otravleniya.json",
  "./en/data/method/m11-travmy.json",
  "./en/data/method/m12-sudorogi.json",
  "./en/data/method/m13-psihologicheskaya-podderzhka.json",
  "./en/data/method/m14-polozhenie-tela.json",
  "./en/data/npa-220n.json",
  "./en/data/npa-323.json",
  "./en/data/npa-list.json",
  "./en/data/npa-police.json",
  "./en/scenarios/bank.json",
  "./en/scenarios/index.json",
  "./tests/test-01-obiazannosti.json",
  "./tests/test-02-algoritm.json",
  "./tests/test-03-slr-and.json",
  "./tests/test-04-krovotecheniya.json",
  "./tests/test-05-situacii.json",
  "./en/tests/index.json",
  "./en/tests/topic-01.json",
  "./en/tests/topic-02.json",
  "./en/tests/topic-03.json",
  "./en/tests/topic-04.json",
  "./en/tests/topic-05.json",
  "./en/tests/topic-06.json",
  "./en/tests/topic-07.json",
  "./en/tests/topic-08.json",
  "./en/tests/topic-09.json",
  "./en/tests/topic-10.json",
  "./en/tests/topic-11.json",
  "./en/tests/topic-12.json",
  "./en/tests/topic-13.json",
  "./en/tests/topic-14.json",
  "./en/tests/topic-15.json",
  "./en/tests/topic-16.json",
  "./en/tests/test-01-obiazannosti.json",
  "./en/tests/test-02-algoritm.json",
  "./en/tests/test-03-slr-and.json",
  "./en/tests/test-04-krovotecheniya.json",
  "./en/tests/test-05-situacii.json",
  "./zh/data/algorithm.json",
  "./zh/data/faq.json",
  "./zh/data/glossary.json",
  "./zh/data/method-index.json",
  "./zh/data/medical-review.json",
  "./zh/data/npa-220n.json",
  "./zh/data/npa-323.json",
  "./zh/data/npa-list.json",
  "./zh/data/npa-police.json",
  "./zh/data/method/m01-pravovye-osnovy.json",
  "./zh/data/method/m02-osmotr-obstanovki.json",
  "./zh/data/method/m03-krovotecheniya.json",
  "./zh/data/method/m04-slr.json",
  "./zh/data/method/m05-and.json",
  "./zh/data/method/m06-ustoychivoe-polozhenie.json",
  "./zh/data/method/m07-inorodnoe-telo.json",
  "./zh/data/method/m08-ozhogi.json",
  "./zh/data/method/m09-pereohlazhdenie.json",
  "./zh/data/method/m10-otravleniya.json",
  "./zh/data/method/m11-travmy.json",
  "./zh/data/method/m12-sudorogi.json",
  "./zh/data/method/m13-psihologicheskaya-podderzhka.json",
  "./zh/data/method/m14-polozhenie-tela.json",
  "./zh/scenarios/bank.json",
  "./zh/scenarios/index.json",
  "./zh/tests/test-01-obiazannosti.json",
  "./zh/tests/test-02-algoritm.json",
  "./zh/tests/test-03-slr-and.json",
  "./zh/tests/test-04-krovotecheniya.json",
  "./zh/tests/test-05-situacii.json",
  "./zh/tests/index.json",
  "./zh/tests/topic-01.json",
  "./zh/tests/topic-02.json",
  "./zh/tests/topic-03.json",
  "./zh/tests/topic-04.json",
  "./zh/tests/topic-05.json",
  "./zh/tests/topic-06.json",
  "./zh/tests/topic-07.json",
  "./zh/tests/topic-08.json",
  "./zh/tests/topic-09.json",
  "./zh/tests/topic-10.json",
  "./zh/tests/topic-11.json",
  "./zh/tests/topic-12.json",
  "./zh/tests/topic-13.json",
  "./zh/tests/topic-14.json",
  "./zh/tests/topic-15.json",
  "./zh/tests/topic-16.json",
  "./field.html",
  "./memo.html",
  "./css/side-rails.css",
  "./js/side-rails.js",
  "./js/lite-pages.js",
  "./js/i18n-zh.js",
  "./plan2-readiness.html",
  "./js/plan2-readiness.js",
  "./css/plan2-readiness.css",
  "./bank-review.html",
  "./js/bank-review-core.js",
  "./js/bank-review.js",
  "./css/bank-review.css",
  "./data/bank-review/ru.json",
  "./data/bank-review/en.json",
  "./data/bank-review/zh.json",
  "./plan2-relay.html",
  "./plan2-practice.html",
  "./css/plan2-relay.css",
  "./js/plan2-relay-core.js",
  "./js/plan2-relay.js",
  "./js/plan2-practice.js",
  "./plan2-classroom.html",
  "./plan2-projector.html",
  "./js/plan2-classroom-core.js",
  "./js/plan2-classroom.js",
  "./js/plan2-projector.js",
  "./css/plan2-classroom.css",
  "./icons/plan2-station-k7.svg",
  "./js/plan2-entry-gate.js",
  "./css/plan2-entry-gate.css",
  "./css/plan2-onehand.css",
  "./js/plan2-onehand.js",
  "./assets/plan2-relay/number-gap.wav",
  "./assets/plan2-relay/place-gap.wav",
  "./bank-workshop.html",
  "./css/bank-workshop.css",
  "./css/plan2-relay-group.css",
  "./js/bank-workshop-core.js",
  "./js/bank-workshop.js",
  "./js/plan2-relay-group.js",
  "./plan2-study.html",
  "./css/plan2-study.css",
  "./js/plan2-study.js",
  "./js/plan2-study-access.js",
  "./lab/acceptance/core.js",
  "./lab/acceptance/data.js",
  "./lab/acceptance/index.html",
  "./lab/acceptance/style.css",
  "./lab/acceptance/ui.js",
  "./lab/bank/css/journey.css",
  "./lab/bank/data/reference-v1.json",
  "./lab/bank/index.html",
  "./lab/bank/js/journey-core.js",
  "./lab/bank/js/journey.js",
  "./lab/classroom/app.js",
  "./lab/classroom/core.js",
  "./lab/classroom/index.html",
  "./lab/classroom/observer-core.js",
  "./lab/classroom/observer-ui.js",
  "./lab/classroom/observer.css",
  "./lab/classroom/observer.html",
  "./lab/classroom/station-code.svg",
  "./lab/classroom/style.css",
  "./lab/classroom/workshop-core.js",
  "./lab/classroom/workshop-ui.js",
  "./lab/classroom/workshop.css",
  "./lab/classroom/workshop.html",
  "./lab/groups/index.html",
  "./lab/groups/style.css",
  "./lab/groups/teacher-core.js",
  "./lab/groups/teacher-ui.js",
  "./lab/controls.css",
  "./lab/index.css",
  "./lab/index.html",
  "./lab/pilot/index.html",
  "./lab/pilot/pilot.js",
  "./lab/pilot/style.css",
  "./lab/media/assets/a1.webm",
  "./lab/media/assets/a2.webm",
  "./lab/media/assets/b1.webm",
  "./lab/media/assets/b2.webm",
  "./lab/media/assets/interrupt.wav",
  "./lab/media/assets/noise.wav",
  "./lab/media/assets/source.wav",
  "./lab/media/index.html",
  "./lab/media/panorama/index.html",
  "./lab/media/panorama/panorama.css",
  "./lab/media/panorama/panorama.js",
  "./lab/media/rehearsal.html",
  "./lab/media/rehearsal.js",
  "./lab/media/style.css",
  "./lab/media/ui.js",
  "./lab/planqa/index.html",
  "./lab/planqa/organizer-core.js",
  "./lab/planqa/organizer-ui.js",
  "./lab/planqa/print-catalog.html",
  "./lab/planqa/print-learner.html",
  "./lab/planqa/print-teacher.html",
  "./lab/planqa/style.css",
  "./lab/planqa/workflow-core.js",
  "./lab/planqa/workflow-ui.js",
  "./lab/planqa/workflow.html",
  "./lab/relay/assets/plan2-relay/number-gap.wav",
  "./lab/relay/assets/plan2-relay/place-gap.wav",
  "./lab/relay/css/plan2-relay-group.css",
  "./lab/relay/css/plan2-relay.css",
  "./lab/relay/css/relay-observer.css",
  "./lab/relay/index.html",
  "./lab/relay/js/plan2-practice.js",
  "./lab/relay/js/plan2-relay-core.js",
  "./lab/relay/js/plan2-relay-group.js",
  "./lab/relay/js/relay-observer-core.js",
  "./lab/relay/js/relay-observer-ui.js",
  "./lab/relay/observer.html",
  "./lab/room/index.html",
  "./lab/room/room.css",
  "./lab/room/room.js",
  "./lab/room/three.core.js",
  "./lab/room/three.module.js",
  "./lab/speech/index.html",
  "./lab/speech/speech.css",
  "./lab/speech/speech.js",
  "./lab/speech/vosk.js",
  "./lab/study/index.html",
  "./lab/study/study-access.js",
  "./lab/study/study.css",
  "./lab/study/study.js",
  "./lab/transfer/core.js",
  "./lab/transfer/index.html",
  "./lab/transfer/style.css",
  "./lab/transfer/ui.js"
];

const publicKey = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEy9v8wXEFWKEbqphYs+fq9r+cxVu9sUlQDGlHFuaLu8wv2e0lE+ZIJYykXExp1ZzWFuU+tqlzexszVZgMtknkQg==";
const official = "https://clashroalartemon-max.github.io/first-aid-multitool/";
const base = new URL("./", self.location.href);
const manifestURL = new URL("release.json",base).href;
const signatureBytes = value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const cachePrefix = CACHE+"-first-aid-"+base.pathname+"-";
const storeName = cachePrefix+publicKey.slice(-25);
const paths = new Set(CORE.filter(p=>p!=="./").map(p=>p.slice(2)).concat("sw.js"));

async function verifiedManifest(response) {
  if (!response?.ok || response.redirected) throw Error("No signed release");
  const {key,payload,signature}=await response.json();
  if (key!==publicKey || payload?.format!=="first-aid-release-1" || payload.site!==official ||
      Object.keys(payload.files).length!==paths.size || [...paths].some(path=>!payload.files[path]))
    throw Error("Unexpected release");
  const signer=await crypto.subtle.importKey("spki",signatureBytes(key),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const verified=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},signer,
    signatureBytes(signature),new TextEncoder().encode(JSON.stringify(payload)));
  if (!verified) throw Error("Invalid signature");
  return {...payload.speech,...payload.images,...payload.files};
}
const fileRequest=(path,files,cacheMode="reload")=>new Request(new URL(path,base),{
  cache:cacheMode,mode:"same-origin",credentials:"omit",redirect:"error",integrity:"sha256-"+files[path]
});
// Standards-native HTTP revalidation. Browser-managed
// conditional HTTP cache behavior only; never consult/copy a prior SW store.
// Signed bytes do not bind response metadata. In particular a wrong
// executable MIME type plus nosniff can make a fully signed offline copy
// unusable after activation. Validate only the browser-facing path classes.
const scriptMime=new Set(["application/ecmascript","application/javascript","application/x-ecmascript","application/x-javascript","text/ecmascript","text/javascript","text/javascript1.0","text/javascript1.1","text/javascript1.2","text/javascript1.3","text/javascript1.4","text/javascript1.5","text/jscript","text/livescript","text/x-ecmascript","text/x-javascript"]);
function compatibleMime(response,path){
  const mime=(response.headers.get("content-type")||"").split(";",1)[0].trim().toLowerCase();
  if(path.endsWith(".js"))return scriptMime.has(mime);
  if(path.endsWith(".css"))return mime==="text/css";
  if(path.endsWith(".html"))return mime==="text/html";
  if(path.endsWith(".svg"))return mime==="image/svg+xml";
  return true;
}
const hashMatches=async(response,path,files)=>{
  if(response?.status!==200||response.redirected||response.type!=="basic"||response.url!==new URL(path,base).href||response.headers.has("content-range")||!files[path]||!compatibleMime(response,path))return false;
  const digest=await crypto.subtle.digest("SHA-256",await response.clone().arrayBuffer());
  return btoa(String.fromCharCode(...new Uint8Array(digest)))===files[path];
};
async function fetchInstallAsset(path,files){
  // An HTTP cache validator is not an integrity assertion. A no-cache fetch
  // must still pass the new signed body digest, exact URL/status and SRI.
  try{
    const revalidated=await fetch(fileRequest(path,files,"no-cache"));
    if(await hashMatches(revalidated,path,files))return revalidated;
  }catch{/* One forced fresh retry on invalid/missing revalidated response. */}
  const fresh=await fetch(fileRequest(path,files,"reload"));
  if(!await hashMatches(fresh,path,files))throw Error("Unverified target asset");
  return fresh;
}
const rawDigest=async response=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",await response.clone().arrayBuffer()))));
const exactManifestResponse=response=>response?.status===200&&!response.redirected&&response.type==="basic"&&response.url===manifestURL&&!response.headers.has("content-range");
async function exactManifestRecord(cache,expectedDigest){
  const cached=await cache.match(manifestURL);
  if(!exactManifestResponse(cached))throw Error("Invalid target manifest response");
  await verifiedManifest(cached?.clone());
  if(await rawDigest(cached)!==expectedDigest)throw Error("Target manifest collision or incomplete record");
}
// The existing same-key store may contain legitimate on-demand optional
// assets. Only paths both signed and accepted by the actual fetch handler are
// eligible. Fresh installation remains exactly CORE plus manifest.
const optionalPath=path=>/^(?:(?:(?:en|zh)\/)?scenarios\/media|media\/method)\/[a-z0-9_-]+\.svg$/.test(path)||/^lab\/speech\/(?:ru022-\d\d\.bin|worker\.js)$/.test(path);
async function exactTargetKeys(cache,includeManifest,optionalFiles=null){
  const expected=new Set([...paths].map(path=>new URL(path,base).href));
  if(includeManifest)expected.add(manifestURL);
  const allowedOptionals=new Map(optionalFiles?Object.keys(optionalFiles).filter(path=>!paths.has(path)&&optionalPath(path)).map(path=>[new URL(path,base).href,path]):[]);
  const seenOptional=new Set();
  for(const request of await cache.keys()){
    if(request.method!=="GET")throw Error("Unexpected target cache keys");
    if(expected.delete(request.url))continue;
    const optional=allowedOptionals.get(request.url);
    if(!optional||seenOptional.has(optional))throw Error("Unexpected target cache keys");
    seenOptional.add(optional);
  }
  if(expected.size!==0)throw Error("Unexpected target cache keys");
  return [...seenOptional].sort();
}
async function completeTarget(cache,files,includeManifest=false,allowExistingOptionals=false){
  const optionals=await exactTargetKeys(cache,includeManifest,allowExistingOptionals?files:null);
  const expected=[...paths,...optionals];
  for(let offset=0;offset<expected.length;offset+=4){
    const checks=await Promise.all(expected.slice(offset,offset+4).map(async path=>hashMatches(await cache.match(new URL(path,base)),path,files)));
    if(checks.some(x=>!x))throw Error("Incomplete verified target cache");
  }
  // Refuse a changing key set rather than silently activating an unverified
  // newly added optional. Existing namespace is never deleted on failure.
  const finalOptionals=await exactTargetKeys(cache,includeManifest,allowExistingOptionals?files:null);
  if(JSON.stringify(finalOptionals)!==JSON.stringify(optionals))throw Error("Target cache keys changed during verification");
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const response=await fetch(manifestURL,{cache:"no-store",mode:"same-origin",credentials:"omit",redirect:"error"});
    if(!exactManifestResponse(response))throw Error("Invalid target manifest response");
    const files=await verifiedManifest(response.clone());
    const expectedManifestDigest=await rawDigest(response);
    const names=await caches.keys();
    // Same key namespace can already be active: never clear or overwrite it
    // on collision. A complete exact signed store can be safely retained;
    // an incomplete/ambiguous one fails closed for operator inspection.
    if(names.includes(storeName)){
      const existing=await caches.open(storeName);
      await exactManifestRecord(existing,expectedManifestDigest);
      await completeTarget(existing,files,true,true);
      await exactManifestRecord(existing,expectedManifestDigest);
      await self.skipWaiting();return;
    }
    const cache=await caches.open(storeName);
    try {
      const expected=[...paths];
      for(let offset=0;offset<expected.length;offset+=4){
        // allSettled prevents a late put from racing cleanup after a sibling failure.
        const outcomes=await Promise.allSettled(expected.slice(offset,offset+4).map(async path=>{
          const asset=await fetchInstallAsset(path,files);
          await cache.put(new URL(path,base),asset);
        }));
        if(outcomes.some(x=>x.status==="rejected"))throw Error("Failed target cache batch");
      }
      await completeTarget(cache,files);
      // Verified manifest is readiness record and is written last.
      await cache.put(manifestURL,response);
      await exactManifestRecord(cache,expectedManifestDigest);
      await exactTargetKeys(cache,true);
    } catch (error) {
      await caches.delete(storeName);
      throw error;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) {
      if(name===storeName) continue;
      // The version prefix can change; compare the exact scope and key-tag format.
      const oldSigned = /^pp-v\d+\.\d+-first-aid-(.*)-([A-Za-z0-9+/]{23}==)$/.exec(name);
      if(oldSigned && oldSigned[1]===base.pathname) await caches.delete(name);
      else if(/^pp-v\d+\.\d+$/.test(name)){
        const old=await caches.open(name);
        // Historical global cache names were not scope-qualified. Seeing our
        // index does not prove that the entire namespace belongs to us.
        // Keep any mixed or ambiguous legacy store; only delete a store
        // whose keys are all canonical current-scope known paths.
        if(await old.match(new URL("index.html",base))){
          const keys=await old.keys();
          const owned=keys.length>0&&keys.every(request=>{
            const url=new URL(request.url);
            if(request.method!=="GET"||url.origin!==base.origin||url.search||url.hash||!url.pathname.startsWith(base.pathname))return false;
            const relative=url.pathname.slice(base.pathname.length);
            // A nested index can be the root of a more specific legacy
            // registration even when its resource is in our own CORE.
            // That shared namespace is ambiguous, not ours to erase.
            if(relative.endsWith("/index.html"))return false;
            return relative===""||relative==="release.json"||paths.has(relative);
          });
          if(owned)await caches.delete(name);
        }
      }
    }
    await self.clients.claim();
  })());
});
let manifest;
async function loadManifest(cache){
  const cached=await cache.match(manifestURL);
  try{
    if(!exactManifestResponse(cached))throw Error("Invalid cached release response");
    return {files:await verifiedManifest(cached.clone()),response:cached};
  } catch {
    const fresh=await fetch(manifestURL,{cache:"no-store",mode:"same-origin",credentials:"omit",redirect:"error"});
    if(!exactManifestResponse(fresh))throw Error("Invalid release replacement response");
    const files=await verifiedManifest(fresh.clone());
    let persisted=false;
    // A runtime recovery may serve the exact pinned online response even
    // when quota denies its cache write. This is not install readiness:
    // installation still requires the complete persistent signed store.
    try{
      await cache.put(manifestURL,fresh.clone());
      persisted=true;
    }catch(error){if(error.name!=="QuotaExceededError")throw error;}
    if(persisted)await exactManifestRecord(cache,await rawDigest(fresh));
    return {files,response:fresh};
  }
}
async function serve(path) {
  const cache=await caches.open(storeName);
  if(path==="release.json"){
    // Never use an in-memory manifest response for a later request. A
    // missing persistent record must be independently verified online.
    try{
      const verified=await loadManifest(cache);
      manifest=Promise.resolve(verified.files);
      return verified.response;
    }catch(error){manifest=null;throw error;}
  }
  if(!manifest) manifest=loadManifest(cache).then(verified=>verified.files).catch(e=>{manifest=null;throw e;});
  const files=await manifest;
  if(!Object.prototype.hasOwnProperty.call(files,path)) throw Error("Unlisted resource");
  const url=new URL(path,base);
  const hit=await cache.match(url);
  try{
    if(await hashMatches(hit,path,files)) return hit;
  }catch{/* An unreadable cached body can be repaired from the same signed release. */}
  // Runtime recovery uses the same canonical response and signed digest
  // requirements as installation, not merely a successful HTTP status or SRI.
  const verified=await fetch(fileRequest(path,files));
  if(!await hashMatches(verified,path,files)) throw Error("No verified replacement");
  // A full cache must not discard a valid response after connectivity returns.
  try { await cache.put(url,verified.clone()); } catch (error) {
    if(error.name!=="QuotaExceededError") throw error;
  }
  return verified;
}
self.addEventListener("fetch",event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=="GET" || url.origin!==base.origin || !url.pathname.startsWith(base.pathname)) return;
  let path=url.pathname.slice(base.pathname.length)||"index.html";
  // Static hosting redirects a directory spelling without the final slash.
  // Preserve that navigation semantics offline only for an exact signed
  // directory index; serving its HTML at the wrong URL breaks relative paths.
  // This redirect does not create an alias cache record, or authorize bytes.
  if(req.mode==="navigate" && !path.endsWith("/") && paths.has(path+"/index.html")){
    const canonical=new URL(url.href);
    canonical.pathname+="/";
    event.respondWith(Promise.resolve(Response.redirect(canonical.href,302)));
    return;
  }
  // Static hosting serves directory indexes online. Offline, use only a
  // canonical index already listed in the exact signed CORE; no broad
  // navigation fallback or alias cache entry for unknown paths.
  if(path.endsWith("/") && paths.has(path+"index.html"))path+="index.html";
  if(!paths.has(path) && path!=="release.json" && !optionalPath(path)) return;
  event.respondWith(serve(path).catch(()=>Response.error()));
});

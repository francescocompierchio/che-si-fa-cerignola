"""Perimetro verificabile per lo sviluppo interattivo autorizzato dal titolare.

Eseguire la versione presente su origin/main, non quella del candidato.
Controllo di percorso e integrità minima: non sostituisce la revisione del diff.
"""
import hashlib
import json
import os
import re
import subprocess
from html.parser import HTMLParser
from urllib.parse import urlsplit

ALLOWED = frozenset(["index.html","ui.css","ui.js","community.css","app-extras.js","side-panels.js","event-tools.js","event-page.js","pull-refresh.js","csf-icon-v2.svg","csf-icon-maskable-v2.svg","tests/browser-smoke.cjs"])

# PR #182: verifica modalità, stato, percorsi e SHA dei blob prima/dopo.
# git diff --raw --full-index --abbrev=40 -z --no-renames origin/main HEAD | sha256sum
MIGRATION_BRANCH = "sviluppo/migrazione-dominio-20261203"
MIGRATION_DIFF = "ed1251f5317880b8edeb64db6db8e49210eb6cf9559901c19d4c1de98cfc7d54"
MIGRATION_SCRIPT_VERSIONS = {
    "metrics.js?v=35": "metrics.js?v=34",
    "community-auth-flow.js?v=2": "community-auth-flow.js?v=1",
}

MODERATION_BRANCH = "sviluppo/gestione-evidenza-20261205"
# PR #195: eccezione una tantum, diff raw completo con blob esatti.
MODERATION_RAW = (
    b":100644 100644 6451af2178c7ce289a088e1b29168d1ffd7aa4d9 77dc179f3e2f43cfb148a2b08ae3ea8064ee6553 M\0admin.html\0"
    b":000000 100644 0000000000000000000000000000000000000000 984c70c845608dedbd438beeb3f7e3a6ee47692f A\0docs/moderazione-eventi.fragment.json\0"
    b":000000 100644 0000000000000000000000000000000000000000 a287d27d599422f5d6a2bf42fa7eadbefcf9e40e A\0docs/proposta-gestione-evidenza.md\0"
    b":000000 100644 0000000000000000000000000000000000000000 b10866c588e402f790ed8a261a7e4bd772e72729 A\0event-moderation.js\0"
    b":100644 100644 a69f95be8d6b94179229285d1ad9e187f4f779d4 60090b5f1496c1eb871a0ca905f59136d19dfc49 M\0index.html\0"
    b":000000 100644 0000000000000000000000000000000000000000 07cb9a32cee4331baf7299fda3945ac72105f40e A\0tests/event-moderation-rules.cjs\0"
    b":000000 100644 0000000000000000000000000000000000000000 be80b7e27702e985e6e3e9a15a0ead0d7c491a7e A\0tests/event-moderation.cjs\0"
    b":100644 100644 23281ce23c46b5a599c3f12ff899da3ead1456b6 11518b262903405b1e22a855d9349c1d70512ff3 M\0tests/event-stats-rules.cjs\0"
)
MODERATION_SEO_BRANCH = "sviluppo/evidenza-seo-cache-20261205"
MODERATION_SEO_RAW = (
    b":100644 100644 b10866c588e402f790ed8a261a7e4bd772e72729 a45b69bd31be14763207ba927110004a05ee9549 M\0event-moderation.js\0"
    b":100644 100644 8f5858fb37098152a19023b7919a1066e9cf2144 b64c0a58feaa6de31c7e8cf847b3e83468be6c76 M\0genera_feed_territoriali.js\0"
    b":100644 100644 c307a417b70e19863df501e6d331c73d8be1712b 478e22473456bc6a23186dec79fbf8c097853b6f M\0genera_pagine_eventi.js\0"
    b":100644 100644 4e0675413edf7d087b6c87e2f6613c16a3119273 f05a0059fd1e73401415d7c3f84811d11c432ef2 M\0sw.js\0"
    b":100644 100644 05c4b39daf3c97f63a763907f847e8b8342b4ab9 2d6b19f5e666fefba3f6a0c6c2317fc87632625e M\0tests/browser-smoke.cjs\0"
    b":100644 100644 be80b7e27702e985e6e3e9a15a0ead0d7c491a7e 6a2804f3c423a6a41d2b7ab52c4e208e12fec844 M\0tests/event-moderation.cjs\0"
)

# PR #297: ramo e impronta del diff Git raw completo revisionato.
SEO_RELEASE_BRANCH = "sviluppo/seo-tecnico-cerignola-20261211"
SEO_RELEASE_DIFF = "ac1f7a2132d9e481944ecc9d954c8a5836fdbbc1a904f02bc148c6087cc86215"


# PR #302: autorizzazione puntuale del solo invito facoltativo e test corrispondenti.
AUDIENCE_RELEASE_BRANCH = "sviluppo/consenso-statistiche-visibile-20261211"
AUDIENCE_RELEASE_RAW = (
    b":100644 100644 e9ad0c16e2f50e7b8ff96c3c395cad4fcd025fdc c18a077bc2c0a5cfbb9a376344c51aa51390546c M\0.github/workflows/test-frontend.yml\0"
    b":100644 100644 522758fd1ed7489a3b902eee71266df7a19884e0 a4cfa8ebb33eb0f92292bf8759039ab845af5987 M\0metrics.js\0"
    b":100644 100644 454659b7bb6b9880d2f454c513f136e48e8f2d5c 56ff094f0b52a9485f87add678971cba0fd2a030 M\0privacy.html\0"
    b":100644 100644 0ac02a756aa490a797ec0d06b349a93cd3cdb1ab d2a4ba0140ae7bf338ff71ea039e87dc0bac265f M\0tests/browser-smoke.cjs\0"
)

# PR #304: solo presentazione compatta dell'invito statistico.
COMPACT_CONSENT_BRANCH = "sviluppo/statistiche-fascia-compatta-20261211"
COMPACT_CONSENT_RAW = (
    b":100644 100644 a4cfa8ebb33eb0f92292bf8759039ab845af5987 08a15f0268b5782e6d742e3d2eca597a9861ab34 M\0metrics.js\0"
    b":100644 100644 d2a4ba0140ae7bf338ff71ea039e87dc0bac265f 2336e9046439bd293179b7164a5af02e2993fbbe M\0tests/browser-smoke.cjs\0"
)

# PR #312: eccezione proposta una tantum, vincolata al diff integrale revisionato.
GALLERY_RELEASE_BRANCH = "sviluppo/editoriale-galleria-20261212"
GALLERY_RELEASE_RAW = (
    b":100644 100644 b451040b2e69c7b3946f114e16415b6f3de9a7c6 a8435f4ec4b2f3227d3f374b0e4466935c82fc23 M\0scripts/operazioni-eventi.cjs\0"
    b":100644 100644 4684b54fcccab032b1c3f4ac115ee159dabc8f17 d8f02f3f9396a0919e6638f5306953cebb91c4c7 M\0tests/operazioni-eventi-rules.cjs\0"
    b":100644 100644 669db75a8ee89c171de5b5a2aa1397335758fb3d ac891689247af4cc40c53e3d337f4af3f14c4b73 M\0tests/operazioni-eventi.cjs\0"
)

STATIC_GALLERY_BRANCH = "sviluppo/galleria-agenda-pubblica-20261212"
STATIC_GALLERY_RAW = (
    b":100644 100644 bf003322258c80aa202bb205893d9a125ec66f07 7f8e01f1f68dff3b96a51a5d439136655b4163ba M\0genera_pagine_eventi.js\0"
    b":100644 100644 eb9075a7b7d292858b8cb6b99434b9230d9b04af c2912ebc24f62666c6cfb43afe9c37195981e90f M\0scripts/genera-archivio-pubblico.cjs\0"
    b":100644 100644 61c1353d7797ef880e6d7ec739f23eabd578fd45 050abdee727f9c6ad1e48791c91103385364e6e7 M\0tests/seo-integrity.cjs\0"
)

AGENDA_UI_BRANCH = "sviluppo/agenda-uniforme-20261212"
AGENDA_UI_RAW = (
    b":000000 100644 0000000000000000000000000000000000000000 74b94d1e0c7a5054dec5616693da8d2440b9df5c A\x00404.html\x00"
    b":100644 100644 77dc179f3e2f43cfb148a2b08ae3ea8064ee6553 e971f9936164ddc6625fd267e7cf2a614dff4af2 M\x00admin.html\x00"
    b":000000 100644 0000000000000000000000000000000000000000 584622380e8f63b8ad887e2303f6de836dff454a A\x00agenda-editoriale.js\x00"
    b":000000 100644 0000000000000000000000000000000000000000 47f2cfd3fb74bcbbee2fbcad37f6054448fce376 A\x00agenda-ui.js\x00"
    b":000000 100644 0000000000000000000000000000000000000000 0c226fb74bbfd1572903a83b21ca37cc7465152b A\x00agenda-verifiche.js\x00"
    b":000000 100644 0000000000000000000000000000000000000000 9fe695a8a227444613fda62b765e137bce13a98c A\x00agenda.css\x00"
    b":100644 100644 7f8e01f1f68dff3b96a51a5d439136655b4163ba a94ad19297653285ffed4303ca936a2092bf1c29 M\x00genera_pagine_eventi.js\x00"
    b":100644 100644 cc3b86a5aff1b78b240864bca2f25724729287ee b85d5f2bf5220f20a89fbfa59bd8f5e98eca6334 M\x00index.html\x00"
    b":100644 100644 7ac889f974a93ac0857e707b49e2a787790e6bd0 d637bdfe7e6c134f3e1d7f7c04a83599b0714ea5 M\x00tests/browser-smoke.cjs\x00"
    b":100644 100644 050abdee727f9c6ad1e48791c91103385364e6e7 999d15ad8663165d9b9ba45c806215e51fd19f1e M\x00tests/seo-integrity.cjs\x00"
)

LISTE_VERIFICATE_BRANCH = "sviluppo/agenda-liste-verificate-20261212"
LISTE_VERIFICATE_RAW = (
    b':100644 100644 584622380e8f63b8ad887e2303f6de836dff454a a36b366acdc5c0eccce01e2b2c00a509453f45d8 M\x00agenda-editoriale.js\x00'
    b':100644 100644 47f2cfd3fb74bcbbee2fbcad37f6054448fce376 0a4c4f0c08f24de2d81d29b37d82184ee1a24ad0 M\x00agenda-ui.js\x00'
    b':100644 100644 9fe695a8a227444613fda62b765e137bce13a98c d0c43c2112fc57cfa605c136f7e842d685868d1c M\x00agenda.css\x00'
    b':100644 100644 acb61194a508ca098d93cd2ca94d91831c1752b1 a105fe5069546d63b7c7d1f79fd1313af029308b M\x00event-tools.js\x00'
    b':100644 100644 a94ad19297653285ffed4303ca936a2092bf1c29 02a6603d6e4d6501e87985b50bfb9e4213920550 M\x00genera_pagine_eventi.js\x00'
    b':100644 100644 63bc73eebb64958b8a0fbcffe7c408cc08b50d8a 6b3f992ccff319a1843dc3040c5fa9b6f06239f2 M\x00index.html\x00'
    b':100644 100644 c2912ebc24f62666c6cfb43afe9c37195981e90f cf3a2ba2769aae178d6a2acc8dcad67a6c6002c4 M\x00scripts/genera-archivio-pubblico.cjs\x00'
    b':100644 100644 dd284143336b2e9d1abe0d59af2728650f608d51 1513d28d33a14bbc0e5d70de5fee417a67fe631d M\x00tests/browser-smoke.cjs\x00'
    b':100644 100644 999d15ad8663165d9b9ba45c806215e51fd19f1e 8a8824f0af864bda424e4732742b773297e04d68 M\x00tests/seo-integrity.cjs\x00'
)

# PR #359, solo le modalità, i percorsi e i blob revisionati dal titolare.
AUDIT_BRANCH = "sviluppo/agenda-audit-20261215"
AUDIT_DIFF = "8dee1d17ac7ce9706a13707d82dfb25e51f907b9d69f81f3f49cb7d38bf93899"
RTDB_BRANCH = "sviluppo/protezione-rtdb-20261215"
RTDB_DIFF = "38bdec3780d23028c8c4f84bb4ab17fb6fba8a7ec92e5a7cff412f2ffc6a0a25"

# Proposta #505, solo il diff integrale esatto delle due rettifiche documentate.
RETTIFICHE_NY_BRANCH = "sviluppo/rettifiche-salmo-curci-20261222"
RETTIFICHE_NY_RAW = (
    b":100644 100644 796fe404772ad647fbbf6b9411ce2b337c0dc0a8 ae545c1e2f64bb5895c2bbaf21c1d88989b3ba8a M\0agenda-editoriale.js\0"
    b":100644 100644 2f7967fb971f2c8f1011e696b407cd4638e9bc03 337fb8f6080d86ebc86ea669444ed604664bb261 M\0genera_pagine_eventi.js\0"
    b":100644 100644 297c5fdb64fd475f6ab39a468cd8724adba3e7ed eb094d5b528846f2a135ab9d7fff5973266e708f M\0tests/seo-integrity.cjs\0"
)

# Proposta #510: perimetro esatto della qualità agenda del 23 dicembre.
QUALITA_DIC23_BRANCH = "sviluppo/agenda-qualita-20261223"
QUALITA_DIC23_RAW = b':100644 100644 ae545c1e2f64bb5895c2bbaf21c1d88989b3ba8a fb50e3e8149af160daa1329dc9bd858db8ee11bb M\x00agenda-editoriale.js\x00:000000 100644 0000000000000000000000000000000000000000 375c4ad4d653173dcbd86194d46495bf867e9929 A\x00calendari/index.html\x00:000000 100644 0000000000000000000000000000000000000000 106f06bdacc3edd4c290c8b92fce870a59964f4a A\x00capodanno-2026-27/index.html\x00:000000 100644 0000000000000000000000000000000000000000 22c61ed516b7319768cab340aeb8ec2ab939dc31 A\x00cerignola/index.html\x00:100644 100644 b61d26a9fea0bebe96b8f7eca6323ad38911979f 40171082241af913c3752f0688d048967608510c M\x00event-tools.js\x00:100644 100644 337fb8f6080d86ebc86ea669444ed604664bb261 1e45a3fb3c8c7455ce5c1095c6a876e3e3db8357 M\x00genera_pagine_eventi.js\x00:000000 100644 0000000000000000000000000000000000000000 106f06bdacc3edd4c290c8b92fce870a59964f4a A\x00hub-capodanno/index.html\x00:000000 100644 0000000000000000000000000000000000000000 9da721a2772fa945c2a928c359b7d448ab0bf74d A\x00hub-serate/index.html\x00:000000 100644 0000000000000000000000000000000000000000 21fbcd0ceaf04e471b02393730184ebb707583cf A\x00oggi/index.html\x00:100644 100644 eb094d5b528846f2a135ab9d7fff5973266e708f 4d390c40e2557a931fed80d91d287b1fe133bdb8 M\x00tests/seo-integrity.cjs\x00'

# Proposta #515: soltanto la nuova playlist e il diff esatto revisionato.
MUSIC_DANCE_BRANCH = "sviluppo/playlist-dance-20261223"
MUSIC_DANCE_DIFF = "8fedf8bb7fe4328ab84e276b152fc76ef4f6311c1a2c42078360b4f394de19a8"

# Proposta #517: playlist selezionata dal titolare, esclusivamente diff integrale esatto.
MUSIC_BODY_BRANCH = "sviluppo/playlist-body-weown-20261223"
MUSIC_BODY_DIFF = "01433d365d0398cb5ba479aa3de2da4544c9f786b878f19dcc0688e153dbccf1"

CHAT_ACTIVITY_BRANCH = "sviluppo/chat-notifiche-reali-20261223"
CHAT_ACTIVITY_RAW = b':100644 100644 d4293da8e3b555f3c4333cda85e3ff1a9637de13 d5ad5f462cce9dc60705f2d8ea9e06c4832997e3 M\x00community-database.rules.json\x00:100644 100644 aa7404fc940160a36b50ca1334fdd930b7f38362 74d2980c10a493a8c5cd8639d46799edb10fe8e7 M\x00community-privacy.html\x00:000000 100644 0000000000000000000000000000000000000000 9bb407d8f95d3b1586977626f513eb8576a5d768 A\x00community-unread.js\x00:100644 100644 44f87b0446e90727bafb5f17f0a0395011e210c5 1e646bcb7387541940ec10350839e24a55bad392 M\x00community.js\x00:000000 100644 0000000000000000000000000000000000000000 d4293da8e3b555f3c4333cda85e3ff1a9637de13 A\x00docs/community-database.rules.before-public-activity.json\x00:100644 100644 e43baa17a01bd968767a760dba528fbec779c46c 7c787bbf0ffde8da46381980bceda93ba3efb212 M\x00index.html\x00:100644 100644 793b6c7f416d6ae310d0bfc35d99022a9efb8d26 e9ebdbe54d5f5e025c978fe0aeec62111245adbf M\x00scripts/community_moderator.py\x00:100644 100644 2f3d86bda5c077ad5bb3abcc07a60f545b018374 0e67305e8fd5be7af9594c1e18003d0945027a8a M\x00tests/community-security.cjs\x00'

CREATOR_HELD_BRANCH = "sviluppo/chat-riconoscimento-creatore-20261223"
CREATOR_HELD_RAW = b':100644 100644 d5ad5f462cce9dc60705f2d8ea9e06c4832997e3 ba289c12d78964b5bfd49c4c133d00ded690265d M\x00community-database.rules.json\x00:100644 100644 74d2980c10a493a8c5cd8639d46799edb10fe8e7 011e32311b6e269f17786afd53ef3b027b0f2d67 M\x00community-privacy.html\x00:100644 100644 e58e2091b57b65a204c72ee4f10121ec8fe50ee5 9e0ece846de44ec6c10ec3223fa4a00fbf4e393c M\x00community.css\x00:100644 100644 1e646bcb7387541940ec10350839e24a55bad392 47a36a8765c6df9926854fca52bcf1ae4e57afac M\x00community.js\x00:000000 100644 0000000000000000000000000000000000000000 d5ad5f462cce9dc60705f2d8ea9e06c4832997e3 A\x00docs/community-database.rules.before-creator-held.json\x00:100644 100644 a77f847f46d814d8d42cfb128fc8192d100c9a3b 5a77bc32199dc400d42b9b951ca3aef6c8b91968 M\x00index.html\x00:100644 100644 e9ebdbe54d5f5e025c978fe0aeec62111245adbf 522c3f4eecab643befdee8725ba84d0d3c7b52dc M\x00scripts/community_moderator.py\x00:100644 100644 0e67305e8fd5be7af9594c1e18003d0945027a8a 1c6cae36969ba1ce22d1e195867fafc0082ce23f M\x00tests/community-security.cjs\x00'

# PR #530: solo i blob esatti delle finestre aggregate del contatore.
VIEWS_PERIOD_BRANCH = "sviluppo/statistiche-periodi-20261223"
VIEWS_PERIOD_RAW = b':100644 100644 065953692a885ccee76713d257b4c831ec876ebe 49f9099c5e69d04e8217c6a229c11d3acf5c85e2 M\x00.github/workflows/statistiche-aggregate.yml\x00:100644 100644 f1396b4a327b7f3c6933d1a84c05a939fd1601e3 49394f42fe66761f34c98c15a22addb7d5923d62 M\x00.github/workflows/sync-event-stats.yml\x00:100644 100644 2e9f7ff26e8daaaf70b7f429d40cdcd959594959 93421e07ae900e0091696324bffd7cc5b3db0132 M\x00.github/workflows/test-event-stats.yml\x00:100644 100644 072001ccb354ae1d1dc46d87aca52a37147463e6 e09b3e983db1029a8393973023b247f1b5ffee52 M\x00.github/workflows/test-frontend.yml\x00:100644 100644 5a77bc32199dc400d42b9b951ca3aef6c8b91968 588b130f96340ee3a487abae0190c0dd0f70f5ba M\x00index.html\x00:100644 100644 08a15f0268b5782e6d742e3d2eca597a9861ab34 4f19aee257c979cecb0ad6702627125d1cfd07ae M\x00metrics.js\x00:100644 100644 4db8c04717312b64213e211d30889a85f32513f9 9569393491809388902f5db2b408ce6186199b16 M\x00privacy.html\x00:100644 100644 0288294ebbac6929a230ef0c874a662398177521 ebc82968b75922e3226982068cf3146dbef08d8b M\x00public-views.js\x00:100644 100644 189d7bd0e00b908900d2aed2e244e1f3b6602e67 bae743305afe82cb68bea24b39011e362f530325 M\x00scripts/statistiche-aggregate.cjs\x00:100644 100644 7383fcf05aad200e27cdbf35d080a28f66db77f7 6c8331c6744cff99e8d639cbb97897af20c73ceb M\x00scripts/sync-event-stats.cjs\x00:100644 100644 25fa9f3d21e5cb8fd3b5f6fa6c75ce6cd7b95e02 7baaf49c773566eaa1b3357ad1adf89df66d4f17 M\x00sw.js\x00:100644 100644 11d0f6da0c4ef0cc077dbbd53bb92ec8a30b21ab a7412068a2bac370ee75cd6a68da5cecdbba158f M\x00tests/browser-smoke.cjs\x00:100644 100644 99c1cae9d5b583acc9eb516a66f57e20d4c6d032 2bd57aec8e57a5d6503208899b0f22a239007694 M\x00tests/statistiche-aggregate.cjs\x00:000000 100644 0000000000000000000000000000000000000000 46b748ab279f3647d6db089c697ce16e2e1b9d3a A\x00tests/view-period-rules.cjs\x00:100644 100644 5298efd9155636a955d2fea1e4106173dbfe16be af891792e7ed11ae6e0f59c44aaf02526a31971c M\x00tests/visualizzazioni.cjs\x00:000000 100644 0000000000000000000000000000000000000000 155e33474dc9b0be6a7fc4dd0e025fa024e2ccba A\x00views-periods.rules.json\x00'

VIEWS_EXACT_BRANCH = "sviluppo/visualizzazioni-solo-esatte-20261223"
VIEWS_EXACT_RAW = b':100644 100644 e09b3e983db1029a8393973023b247f1b5ffee52 16eef2d85cecf73968b29955c96f7033343692f5 M\x00.github/workflows/test-frontend.yml\x00:100644 100644 4647b0090b1bae52eebfa4ef9d19b7054af6313a d8a31c1a64e846991742d628f8c785736492f837 M\x00index.html\x00:100644 100644 4f19aee257c979cecb0ad6702627125d1cfd07ae 6ee8ae482ca163323c3c015e56290ceca584da1c M\x00metrics.js\x00:100644 100644 ebc82968b75922e3226982068cf3146dbef08d8b 21ef68e40831fd90f903d5d81bdbd5c5ddf7d4a4 M\x00public-views.js\x00:100644 100644 7baaf49c773566eaa1b3357ad1adf89df66d4f17 9292f0a0afad6397e7f6b39cb9cd0e1754f62efb M\x00sw.js\x00:100644 100644 3a791511c4c168d3d2b5132b05826b0e2eda3251 6d14f4bca7043a2516ded5ad3c78ea28738d031a M\x00tests/browser-smoke.cjs\x00:100644 100644 af891792e7ed11ae6e0f59c44aaf02526a31971c 83dd4d216791a2caa428d7c9c2bb47af4e7b8b52 M\x00tests/visualizzazioni.cjs\x00'

# PR #545, revisione puntuale Vigilia; nessun ampliamento dei file ammessi.
VIGILIA_DATA_BRANCH = "sviluppo/vigilia-qualita-indicizzazione-20261224"
VIGILIA_DATA_RAW = b':100644 100644 fb50e3e8149af160daa1329dc9bd858db8ee11bb d3ecf5da74a33f1009890f3a02b59386d456a6d5 M\x00agenda-editoriale.js\x00:100644 100644 26c2122b26176b564560ef1589a6a44ed9e14595 360318199571710f98d39ba5aaaa3051656d1355 M\x00agenda-ui.js\x00:000000 100644 0000000000000000000000000000000000000000 2d1a54bef7089c9836e5eaeb9933ea399d175869 A\x00che-si-fa-cerignola/index.html\x00:100644 100644 1e45a3fb3c8c7455ce5c1095c6a876e3e3db8357 556df7e6331c6c0ff3f856c2e013690ce4b881c3 M\x00genera_pagine_eventi.js\x00:100644 100644 e96e56c0f5040e9cf28b56cc07a48aefe6210520 283831858b457fc74e4a5f6782101a3f30ffdfe8 M\x00index.html\x00:100644 100644 63a787bd9723e3278489d81d3951bd7abea1594d 32193e005af112327b376133edb3538e141abb5f M\x00tests/browser-smoke.cjs\x00:100644 100644 4d390c40e2557a931fed80d91d287b1fe133bdb8 877bada177163bcb3f7edf87d2911f09af9b7c8b M\x00tests/seo-integrity.cjs\x00'

# PR #551: candidata specifica, nessuna estensione del perimetro ordinario.
CREATOR_REVIEWED_BRANCH = "sviluppo/creatore-annunci-verificati-20261224"
CREATOR_REVIEWED_RAW = b':100644 100644 522c3f4eecab643befdee8725ba84d0d3c7b52dc 92706ca5a2df4eb52feffa73fdd41229faac310c M\x00scripts/community_moderator.py\x00'

# PR #554: pagina e dati sportivi separati, diff esatto revisionabile.
SPORT_RELEASE_BRANCH = "sviluppo/sport-cerignola-20261224"
SPORT_RELEASE_RAW = b':100644 100644 16eef2d85cecf73968b29955c96f7033343692f5 b7666dfd4b246a5f159560a19f8ccac386c77852 M\x00.github/workflows/test-frontend.yml\x00:000000 100644 0000000000000000000000000000000000000000 1c492831ff4e20f657ff591e5020ff3e483529c3 A\x00eventi/sport.html\x00:100644 100644 556df7e6331c6c0ff3f856c2e013690ce4b881c3 559142b02032ab8db6a927c08838b281d22dd3fb M\x00genera_pagine_eventi.js\x00:100644 100644 9b682814ebef6e30385ca7649bf88ced47403e30 401494857700b1f8435ca60edab81ffa32612560 M\x00index.html\x00:000000 100644 0000000000000000000000000000000000000000 d18f332f5c0d497b19c9c9b7b29c7594a375c7c3 A\x00sport-calendario.json\x00:100644 100644 0ca527dada73f6110282a48bf16fda59da59f725 56aa696dc70ee2a159476ed8e89dc75ce5f2db96 M\x00tests/browser-smoke.cjs\x00:100644 100644 877bada177163bcb3f7edf87d2911f09af9b7c8b ad67f68e5ca3eb5b26da8ed77ab57ed389e51187 M\x00tests/seo-integrity.cjs\x00'

# PR #562: eccezione puntuale, solo il diff raw revisionato dal titolare.
VIGILIA_SERATE_PRESEPE_BRANCH = "sviluppo/vigilia-serate-presepe-20261224"
VIGILIA_SERATE_PRESEPE_DIFF = "940b5d79d30bfd6ec953164a45f94328bf2776bc667eae35a8d8ca3e719267b0"

# PR #568: esattamente il candidato revisionato, nessuna autorizzazione generale.
VIEWS_MINIMA_BRANCH = "sviluppo/statistiche-minimi-certificati-20261226"
VIEWS_MINIMA_DIFF = "cec3e1ad909c5c9cfd6f7da41191460b3331da621d8352a8a929ccf75dfc2de8"

def validate_raw(raw, branch=""):
    """Solo file esplicitamente ammessi, normali (non link/submodule/eseguibili)."""
    # PR #610: solo due correzioni documentate, dopo revisione indipendente del titolare.
    barletta_dettagli = (branch == "sviluppo/barletta-dettagli-20270101" and
                        hashlib.sha256(raw).hexdigest() == "5891fe000b2376d6f6df29df5e6f5cca3d8b36e95ff51b4442118d56ff1f8fcf")
    # PR #608: sole locandine verificate e regressione, dopo revisione indipendente del titolare.
    locandine_sando = (branch == "sviluppo/locandine-sando-20270101" and
                       hashlib.sha256(raw).hexdigest() == "9e4d2d4a4cdd31f728d3a42796addc73768b6f32dd051f7670483b5dbf34f23a")
    # PR #606: tutela permalink esatta dopo revisione indipendente del titolare.
    tango_permalink = (branch == "sviluppo/tango-permalink-20270101" and
                       hashlib.sha256(raw).hexdigest() == "06afc993398cad805450419e1f7e3fa1e35525771c46e5503453f7c090cc8ec2")
    # PR #604: solo la proposta esatta dopo revisione indipendente del titolare.
    qualita_agenda = (branch == "sviluppo/qualita-agenda-20270101" and
                      hashlib.sha256(raw).hexdigest() == "28562415fedc532091c34c6a5fdeb44153a5ae8a919443fcefa234b5c7d139fc")
    # PR #601: scadenze statiche e tre locandine, proposta esatta revisionata dal titolare.
    weekend_locandine = (branch == "sviluppo/weekend-scadenza-locandine-20270101" and
                         hashlib.sha256(raw).hexdigest() == "641dfd3ae13c8bb74e3defaeb504962fb5d6ae50a97e1af0317bc714ecc3b4f6")
    # PR #599: esatta proposta locandine, dopo revisione indipendente del titolare.
    locandine_originali = (branch == "sviluppo/locandine-originali-20270101" and
                          hashlib.sha256(raw).hexdigest() == "e448e6d059bffa3fed2514d23b4805566eb5804bf22a9363ed66015bab60e1fc")
    # #572. Solo i tre blob della proposta Gestori, dopo revisione del titolare.
    privacy_gestori = (branch == "sviluppo/privacy-gestori-20261230" and
                       hashlib.sha256(raw).hexdigest() == "d47fbbedc92cc942d86c2707546da6305573a8df828ba04704454e5008579bc6")
    # PR #585: diff puntuale di promozioni.js e del test calendario.
    gestori_affidabilita = (branch == "sviluppo/gestori-affidabilita-20270101" and
                            hashlib.sha256(raw).hexdigest() == "2adca16eb17fcb0bf7e362ae6e3ebdaead24dcf5244aca688565d53ed59ebc16")
    gestori_play = (branch == "sviluppo/gestori-billing-20261230" and
                    hashlib.sha256(raw).hexdigest() == "ad0dc25ab7d5e1346e2bb8a4e9475fce17a6c6cb8a9c23dfe22c682d0d987ace")
    gestori = (branch == "sviluppo/evidenza-gestori-20261230" and
               hashlib.sha256(raw).hexdigest() == "07bf7ce9e8ac93c3c938e784c60d230ae0a77c43ed37a90fc13e77bc552fe422")
    # Solo le due modifiche approvate per i permalink storici del 1 gennaio.
    canonici_storici = (branch == "sviluppo/canonical-storici-20270101" and
                        hashlib.sha256(raw).hexdigest() == "95aadf368006dc0c0a92285233716d34a553985f5472541ddfca17290dcb5681")
    # PR #588: due file del Guardiano revisionati dal titolare.
    guardiano_diagnosi = (branch == "sviluppo/guardiano-diagnosi-20270101" and
                         hashlib.sha256(raw).hexdigest() == "dc3b01fc810b25fc570541c97da1f0bb14d09b1c542eaed51ed877e87d6afb1c")
    # PR #583: solo i due file del diff approvato dal titolare il 31/12/2026.
    scadenze_rettifiche = (branch == "sviluppo/scadenze-rettifiche-20261231" and
                           hashlib.sha256(raw).hexdigest() == "e699aa65e31762687f63bbc867acd1d460d8056b9bbd0d007bc57663e5b054ed")
    views_minima = branch == VIEWS_MINIMA_BRANCH and hashlib.sha256(raw).hexdigest() == VIEWS_MINIMA_DIFF
    vigilia_serate_presepe = branch == VIGILIA_SERATE_PRESEPE_BRANCH and hashlib.sha256(raw).hexdigest() == VIGILIA_SERATE_PRESEPE_DIFF
    sport_release = branch == SPORT_RELEASE_BRANCH and raw == SPORT_RELEASE_RAW
    creator_reviewed = branch == CREATOR_REVIEWED_BRANCH and raw == CREATOR_REVIEWED_RAW
    vigilia_data = branch == VIGILIA_DATA_BRANCH and raw == VIGILIA_DATA_RAW
    exact_views = branch == VIEWS_EXACT_BRANCH and raw == VIEWS_EXACT_RAW
    period_views = branch == VIEWS_PERIOD_BRANCH and raw == VIEWS_PERIOD_RAW
    creator_held = branch == CREATOR_HELD_BRANCH and raw == CREATOR_HELD_RAW
    chat_activity = branch == CHAT_ACTIVITY_BRANCH and raw == CHAT_ACTIVITY_RAW
    music_body = branch == MUSIC_BODY_BRANCH and hashlib.sha256(raw).hexdigest() == MUSIC_BODY_DIFF
    music_dance = branch == MUSIC_DANCE_BRANCH and hashlib.sha256(raw).hexdigest() == MUSIC_DANCE_DIFF
    qualita_dic23 = branch == QUALITA_DIC23_BRANCH and raw == QUALITA_DIC23_RAW
    rettifiche_ny = branch == RETTIFICHE_NY_BRANCH and raw == RETTIFICHE_NY_RAW
    audit = branch == AUDIT_BRANCH and hashlib.sha256(raw).hexdigest() == AUDIT_DIFF
    rtdb = branch == RTDB_BRANCH and hashlib.sha256(raw).hexdigest() == RTDB_DIFF
    migration = branch == MIGRATION_BRANCH and hashlib.sha256(raw).hexdigest() == MIGRATION_DIFF
    # PR #187: eccezione una tantum, limitata al singolo workflow e ai blob esatti.
    counters = branch == "sviluppo/collaudo-soglia-online-20261203" and raw == (
        b":100644 100644 1acf146d0c54198025a1f08028d1c23029b304e3 "
        b"0855ef85853d59b53ddfabec31cafdb916b81682 M\0"
        b".github/workflows/verifica-contatori-live.yml\0"
    )
    moderation = (branch, raw) in (
        (MODERATION_BRANCH, MODERATION_RAW),
        (MODERATION_SEO_BRANCH, MODERATION_SEO_RAW),
    )
    # PR #201 e #206: eccezioni separate e limitate ai due diff integrali revisionati.
    event_operations = (branch, hashlib.sha256(raw).hexdigest()) in {
        ("sviluppo/operazioni-eventi-github-20261207", "84edf26064f0ecb11207125467ab4622c8b8fc94822e01eac97b054dc3da1ab9"),
        ("sviluppo/editoriale-trigger-main-20261207", "ab99fa9c1b0d1ce5c32fffc238a9d794db2b86c4ff45e3251a0f7ad69a532c03"),
    }
    seo_release = branch == SEO_RELEASE_BRANCH and hashlib.sha256(raw).hexdigest() == SEO_RELEASE_DIFF
    # PR #308, rilascio atomico dell'agenda e dei derivati revisionati.
    agenda_release = (branch == "sviluppo/duplicato-gota-verificato-20261211" and
                      hashlib.sha256(raw).hexdigest() == "edc2fe16629eac01afa577ee662d885982eac509ac8b8650932cc88cfdca92cc")
    audience_release = branch == AUDIENCE_RELEASE_BRANCH and raw == AUDIENCE_RELEASE_RAW
    compact_consent = branch == COMPACT_CONSENT_BRANCH and raw == COMPACT_CONSENT_RAW
    gallery_release = branch == GALLERY_RELEASE_BRANCH and raw == GALLERY_RELEASE_RAW
    agenda_ui = branch == AGENDA_UI_BRANCH and raw == AGENDA_UI_RAW
    liste_verificate = branch == LISTE_VERIFICATE_BRANCH and raw == LISTE_VERIFICATE_RAW
    static_gallery = branch == STATIC_GALLERY_BRANCH and raw == STATIC_GALLERY_RAW
    fields = raw.split(b"\0")
    if fields[-1] != b"":
        raise ValueError("Diff Git non terminato")
    changed = set()
    fields = fields[:-1]
    if len(fields) % 2:
        raise ValueError("Formato diff Git inatteso")
    for pos in range(0, len(fields), 2):
        meta = fields[pos].decode("ascii").split()
        path = fields[pos + 1].decode("utf-8")
        if len(meta) != 5 or not meta[0].startswith(":"):
            raise ValueError("Metadati Git inattesi")
        old, new, _, _, status = meta
        if ((path not in ALLOWED and not (gestori and path in {"promozioni.js", "sw.js"}) and
             not (gestori_play and path == "promozioni.js") and
             not (gestori_affidabilita and path in {"promozioni.js", "tests/test_discovery.py"}) and
             not (privacy_gestori and path == "privacy.html") and
             not (guardiano_diagnosi and path in {"scripts/guardiano.py", "scripts/test_guardiano.py"}) and
             not ((scadenze_rettifiche or canonici_storici) and path in {"genera_pagine_eventi.js", "tests/seo-integrity.cjs"}) and
             not (locandine_originali and path in {"agenda-editoriale.js", "tests/seo-integrity.cjs"}) and
             not (qualita_agenda and path in {"agenda-editoriale.js", "tests/seo-integrity.cjs"}) and
             not (barletta_dettagli and path in {"agenda-editoriale.js", "tests/seo-integrity.cjs"}) and
             not (locandine_sando and path in {"agenda-editoriale.js", "tests/seo-integrity.cjs"}) and
             not (tango_permalink and path in {"genera_pagine_eventi.js", "tests/seo-integrity.cjs"}) and
             not (weekend_locandine and path in {"agenda-editoriale.js", "agenda-ui.js", "genera_pagine_eventi.js", "scripts/genera-archivio-pubblico.cjs", "tests/browser-smoke.cjs", "tests/seo-integrity.cjs"}) and
             not migration and not counters and not moderation and
             not event_operations and not seo_release and not agenda_release and not audience_release and not compact_consent and not gallery_release and not static_gallery and not agenda_ui and not liste_verificate and not rtdb and not audit and not rettifiche_ny and not qualita_dic23 and not music_dance and not music_body and not chat_activity and not creator_held and not period_views and not exact_views and not vigilia_data and not creator_reviewed and not sport_release and not vigilia_serate_presepe and not views_minima) or new != "100644" or
                (status, old) not in {("M", ":100644"), ("A", ":000000")} or
                path in changed):
            raise ValueError("Modifica fuori perimetro: " + repr(path))
        changed.add(path)
    if not changed:
        raise ValueError("Nessuna modifica di prodotto")
    return changed

class Scripts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.external = []
        self.protected = []
    def handle_starttag(self, tag, attrs):
        if tag != "script":
            return
        src = dict(attrs).get("src")
        if not src:
            return
        u = urlsplit(src)
        if u.scheme or u.netloc:
            self.external.append(src)
        elif u.path.lstrip("./") in {"metrics.js", "public-views.js", "quick-report.js",
              "community-config.js", "community-auth-flow.js", "community-auth-callback.js", "community.js", "community-unread.js"}:
            self.protected.append(src)

def protected_values(html):
    marker = re.search(r"(?m)^\s*const eventiEditoriali\s*=\s*", html)
    if not marker:
        raise ValueError("Archivio editoriale non trovato")
    archive, _ = json.JSONDecoder().raw_decode(html[marker.end():])
    if not isinstance(archive, list):
        raise ValueError("Archivio editoriale non valido")
    config = re.search(r"(?ms)^    const firebaseConfig = \{.*?^    \};", html)
    if not config:
        raise ValueError("Configurazione Firebase non trovata")
    parser = Scripts()
    parser.feed(html)
    return archive, config.group(0), parser.external, parser.protected

def validate_index(before, after, migration=False, chat_activity=False, creator_held=False, period_views=False, exact_views=False, views_minima=False):
    expected = protected_values(before)
    archive, config, external, scripts = protected_values(after)
    if migration:
        scripts = [MIGRATION_SCRIPT_VERSIONS.get(src, src) for src in scripts]
    if chat_activity:
        if scripts.count("community-unread.js?v=1") != 1 or scripts.count("community.js?v=20") != 1:
            raise ValueError("Script badge non corrispondenti al candidato revisionato")
        scripts = ["community.js?v=19" if src == "community.js?v=20" else src
                   for src in scripts if src != "community-unread.js?v=1"]
    if creator_held:
        if scripts.count("community.js?v=21") != 1:
            raise ValueError("Script Creatore non corrispondente al candidato revisionato")
        scripts = ["community.js?v=20" if src == "community.js?v=21" else src for src in scripts]
    if period_views:
        if scripts.count("metrics.js?v=37") != 1:
            raise ValueError("Script contatore periodo non corrispondente al candidato")
        scripts = ["metrics.js?v=36" if src == "metrics.js?v=37" else src for src in scripts]
    if exact_views:
        if scripts.count("metrics.js?v=38") != 1:
            raise ValueError("Script contatore esatto non corrispondente al candidato")
        scripts = ["metrics.js?v=37" if src == "metrics.js?v=38" else src for src in scripts]
    if views_minima:
        if scripts.count("metrics.js?v=39") != 1:
            raise ValueError("Script minimo verificato non corrispondente al candidato")
        scripts = ["metrics.js?v=38" if src == "metrics.js?v=39" else src for src in scripts]
    if expected != (archive, config, external, scripts):
        raise ValueError("Archivio editoriale, configurazione Firebase o script protetti modificati")

def git(*args):
    return subprocess.check_output(["git", *args])

def main():
    subprocess.run(["git", "merge-base", "--is-ancestor", "origin/main", "HEAD"], check=True)
    raw = git("diff", "--raw", "--full-index", "--abbrev=40", "-z",
              "--no-renames", "origin/main", "HEAD")
    branch = os.environ.get("BRANCH", "")
    changed = validate_raw(raw, branch)
    migration = branch == MIGRATION_BRANCH and hashlib.sha256(raw).hexdigest() == MIGRATION_DIFF
    if "index.html" in changed:
        validate_index(git("show", "origin/main:index.html").decode("utf-8"),
                       git("show", "HEAD:index.html").decode("utf-8"), migration=migration, chat_activity=(branch == CHAT_ACTIVITY_BRANCH and raw == CHAT_ACTIVITY_RAW), creator_held=(branch == CREATOR_HELD_BRANCH and raw == CREATOR_HELD_RAW), period_views=(branch == VIEWS_PERIOD_BRANCH and raw == VIEWS_PERIOD_RAW), exact_views=(branch == VIEWS_EXACT_BRANCH and raw == VIEWS_EXACT_RAW), views_minima=(branch == VIEWS_MINIMA_BRANCH and hashlib.sha256(raw).hexdigest() == VIEWS_MINIMA_DIFF))
    print("Perimetro sviluppo valido:", ", ".join(sorted(changed)))

if __name__ == "__main__":
    try:
        main()
    except (ValueError, UnicodeError, subprocess.CalledProcessError) as exc:
        # Non stampare contenuti dei file o configurazioni.
        raise SystemExit("Perimetro sviluppo non valido: " + str(exc))

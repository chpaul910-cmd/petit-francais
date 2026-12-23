#!/usr/bin/env python3
"""Build Akiyama course JSON from the corrected word table and expression list."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROWS = Path("/home/ubuntu/.cursor/projects/workspace/uploads/rows_540d.json")
EXPR = Path("/home/ubuntu/.cursor/projects/workspace/uploads/expr_2465.json")
OUT = ROOT / "src" / "data"

# Day plan from 秋山法文法文課程.md. word nos refer to rows.json.
# Extra items cover plan words that are not separate table rows.
DAYS = [
    {
        "day": 1,
        "title": "打招呼",
        "intro": "今天先記住三句最常用的招呼。看中文、聽法文、跟著念，開口就算完成。",
        "nos": [12, 17, 15],
        "task": "跟自己打一次招呼：先說 Bonjour，再說 Merci，最後說 Au revoir。",
        "model": ("Bonjour ! Merci. Au revoir !", "你好！謝謝。再見！", "/bɔ̃.ʒuʁ mɛʁ.si o ʁə.vwaʁ/", "蹦——如赫，咩赫——西。歐 赫——瓦赫"),
    },
    {
        "day": 2,
        "title": "常用語句",
        "intro": "今天學四個回應：是、否、好厲害、真可惜。聽到消息時就能接話。",
        "nos": [1, 2, 3, 4],
        "task": "聽到好消息說 Super !，聽到壞消息說 C'est dommage !",
        "model": ("Super ! C'est dommage !", "好厲害！真可惜！", "/sy.pɛʁ sɛ dɔ.maʒ/", "須——佩赫！塞 豆——瑪日！"),
    },
    {
        "day": 3,
        "title": "常用語句＋打招呼",
        "intro": "今天練習聽懂之後的回應，並補上晚上的招呼。Au revoir 再複習一次。",
        "nos": [5, 6, 14],
        "review_nos": [15],
        "task": "想像對方說一件事，用 Ah bon ? 或 Ah, d'accord ! 回應。",
        "model": ("Ah bon ? Ah, d'accord !", "是這樣嗎？原來如此！", "/a bɔ̃ a da.kɔʁ/", "阿 蹦？阿 達——扣赫！"),
    },
    {
        "day": 4,
        "title": "禮貌用語",
        "intro": "問路、請人幫忙之前，先把禮貌用語放在嘴邊。",
        "nos": [16, 18, 20, 19],
        "task": "練習一組問候：Ça va ? — Ça va bien, merci. Et toi ?",
        "model": ("Ça va ? Ça va bien, merci. Et toi ?", "一切好嗎？很好，謝謝。你呢？", "/sa va sa va bjɛ̃ mɛʁ.si e twa/", "薩 瓦？薩 瓦 邊，咩赫——西。ㄟ 特瓦？"),
    },
    {
        "day": 5,
        "title": "午安與晚上",
        "intro": "法文白天都用 Bonjour。晚上見面用 Bonsoir，睡前才說 Bonne nuit。",
        "nos": [13, 35, 34],
        "extras": [
            {
                "id": "x-bonne-nuit",
                "zh": "晚安（睡前）",
                "fr": "Bonne nuit !",
                "ipa": "/bɔn nɥi/",
                "phonetic": "波恩 女伊",
                "speak": "Bonne nuit !",
                "note": "睡前道別用 Bonne nuit；晚上見面用 Bonsoir。",
            }
        ],
        "task": "晚上遇到朋友：Salut ! Ça va ?",
        "model": ("Salut ! Ça va ?", "嗨！一切好嗎？", "/sa.ly sa va/", "薩——呂！薩 瓦？"),
    },
    {
        "day": 6,
        "title": "自我介紹 1",
        "intro": "今天把名字說出來。先用 Paul 練習，之後可以換成你的名字。",
        "nos": [7, 8],
        "task": "說出完整的：Bonjour ! Je m'appelle Paul. Enchanté !",
        "model": ("Bonjour ! Je m'appelle Paul. Enchanté !", "你好！我叫 Paul。很高興認識你！", "/bɔ̃.ʒuʁ ʒə ma.pɛl pɔl ɑ̃.ʃɑ̃.te/", "蹦——如赫！熱 瑪——佩勒 波勒。昂——賞——貼！"),
    },
    {
        "day": 7,
        "title": "自我介紹 2",
        "intro": "今天加上來自哪裡、以及自己是哪裡人。",
        "nos": [9, 124],
        "task": "Je m'appelle Paul. Je viens de Taïwan.",
        "model": ("Je m'appelle Paul. Je viens de Taïwan.", "我叫 Paul。我來自台灣。", "/ʒə ma.pɛl pɔl ʒə vjɛ̃ də taj.wan/", "熱 瑪——佩勒 波勒。熱 維央 德 台灣。"),
    },
    {
        "day": 8,
        "title": "自我介紹 3",
        "intro": "今天介紹工作。句子可以長一點，慢慢說就好。",
        "nos": [10, 206],
        "task": "把名字、國家、工作連成三句。",
        "model": (
            "Je m'appelle Paul. Je viens de Taïwan. Je travaille comme pharmacien dans une clinique.",
            "我叫 Paul。我來自台灣。我在診所當藥師。",
            "/ʒə ma.pɛl pɔl ʒə vjɛ̃ də taj.wan ʒə tʁa.vaj kɔm faʁ.ma.sjɛ̃ dɑ̃.z‿yn kli.nik/",
            "熱 瑪——佩勒 波勒。熱 維央 德 台灣。熱 特哈——外 扣姆 法——瑪——西安 當 雲 克里——尼克。",
        ),
    },
    {
        "day": 9,
        "title": "自我介紹 4",
        "intro": "今天補上興趣。四句自我介紹可以一次說完，大約 30 秒。",
        "nos": [11, 207],
        "task": "四句自我介紹一次說完。",
        "model": (
            "Bonjour ! Je m'appelle Paul. Je viens de Taïwan. Je travaille comme pharmacien dans une clinique. J'aime filmer et monter des vidéos.",
            "你好！我叫 Paul。我來自台灣。我在診所當藥師。我喜歡拍片和剪片。",
            "/bɔ̃.ʒuʁ ʒə ma.pɛl pɔl/",
            "先一句一句說，再說完整段。",
        ),
    },
    {
        "day": 10,
        "title": "主語",
        "intro": "主語是組句的開頭。今天先記 je、tu、il、elle、nous。",
        "nos": [21, 24, 26, 27, 29],
        "task": "用 je / tu / il 各說一句：Je suis… / Tu es… / Il est…",
        "model": ("Je suis pharmacien. Tu es gentil. Il est content.", "我是藥師。你很親切。他很開心。", "/ʒə sɥi faʁ.ma.sjɛ̃ ty ɛ ʒɑ̃.ti il ɛ kɔ̃.tɑ̃/", "熱 隨 法——瑪——西安。居 艾 讓——替。伊勒 艾 空——湯。"),
    },
    {
        "day": 11,
        "title": "所有格",
        "intro": "我的、你的、他的，要跟著後面名詞的性別和單複數變化。",
        "nos": [23, 25, 28],
        "task": "說出 ma mère、mon père、mes amis。",
        "model": ("ma mère, mon père, mes amis", "我的媽媽、我的爸爸、我的朋友們", "/ma mɛʁ mɔ̃ pɛʁ me.z‿a.mi/", "瑪 咩赫，蒙 佩赫，梅 札——米"),
    },
    {
        "day": 12,
        "title": "「是」與這個那個",
        "intro": "être 是「是」。指東西時，單獨用 ça，放在名詞前用 ce / cette。",
        "nos": [61, 30, 31],
        "review_nos": [29],
        "task": "C'est ma mère. Je prends ça.",
        "model": ("C'est ma mère. Je prends ça.", "這是我媽媽。我要這個。", "/sɛ ma mɛʁ ʒə pʁɑ̃ sa/", "塞 瑪 咩赫。熱 普杭 薩。"),
    },
    {
        "day": 13,
        "title": "時間與地點 1",
        "intro": "這裡、那裡，以及今天、明天、昨天。",
        "nos": [36, 38, 40, 42, 44],
        "task": "Aujourd'hui, je travaille.",
        "model": ("Aujourd'hui, je travaille.", "今天我要工作。", "/o.ʒuʁ.dɥi ʒə tʁa.vaj/", "歐——如赫——對，熱 特哈——外。"),
    },
    {
        "day": 14,
        "title": "時間與地點 2",
        "intro": "今天是每週複習日。先記現在、日、週、月、年，再抽幾個舊字自問自答。",
        "nos": [45, 37, 39, 41, 43],
        "task": "把 Day 2～13 的字隨機抽幾個，看中文說法文，再用其中兩個組一句。",
        "model": ("Maintenant, j'ai une semaine.", "現在，我有一週。", "/mɛ̃t.nɑ̃ ʒe yn sə.mɛn/", "曼特——囊，熱 雲 瑟——麥恩。"),
        "reviewDay": True,
    },
    {
        "day": 15,
        "title": "數字",
        "intro": "先記一、二、三，以及自己的年齡。表上的年齡是 37，你可以換成自己的歲數。",
        "nos": [46, 48, 50, 47],
        "task": "說出自己的年齡：J'ai … ans.",
        "model": ("J'ai trente-sept ans.", "我三十七歲。", "/ʒe tʁɑ̃t.sɛ.t‿ɑ̃/", "熱 特杭特——賽 湯。"),
    },
    {
        "day": 16,
        "title": "生日",
        "intro": "生日的月份和日期要由你自己填。這裡不預設任何日期。",
        "nos": [49, 51],
        "task": "填入你的生日，再說：Mon anniversaire est le …（填入你的生日）",
        "model": ("Mon anniversaire est le …", "我的生日是……（填入你的生日）", "/mɔ̃.n‿a.ni.vɛʁ.sɛʁ ɛ lə/", "蒙 納——尼——維赫——塞赫 艾 勒……"),
        "birthday": True,
    },
    {
        "day": 17,
        "title": "動詞：去、來",
        "intro": "aller 和 venir 很常用。先記原形，再記 je 的說法。",
        "nos": [52, 54],
        "task": "Je vais à la gare.",
        "model": ("Je vais à la gare.", "我去車站。", "/ʒə vɛ.z‿a la ɡaʁ/", "熱 維 札 拉 嘎赫。"),
    },
    {
        "day": 18,
        "title": "動詞：有、是",
        "intro": "avoir 是「有」，être 是「是」。兩句放在一起就能介紹人。",
        "nos": [53, 61],
        "task": "J'ai un ami. Il est gentil.",
        "model": ("J'ai un ami. Il est gentil.", "我有一個朋友。他很親切。", "/ʒe œ̃.n‿a.mi il ɛ ʒɑ̃.ti/", "熱 安 納——米。伊勒 艾 讓——替。"),
    },
    {
        "day": 19,
        "title": "動詞：住、工作",
        "intro": "今天把住處和工作說出來。夜班也可以放進自己的句子。",
        "nos": [56, 70],
        "task": "J'habite à Taïwan. Je travaille la nuit.",
        "model": ("J'habite à Taïwan. Je travaille la nuit.", "我住在台灣。我上夜班。", "/ʒa.bit a taj.wan ʒə tʁa.vaj la nɥi/", "熱——比特 阿 台灣。熱 特哈——外 拉 女伊。"),
    },
    {
        "day": 20,
        "title": "動詞：吃、喝、看",
        "intro": "voir 是看見，regarder 是觀看。今天一起記。",
        "nos": [58, 55],
        "task": "Je regarde un film.",
        "model": ("Je regarde un film.", "我看一部電影。", "/ʒə ʁə.ɡaʁd œ̃ film/", "熱 赫——嘎赫德 安 菲勒姆。"),
    },
    {
        "day": 21,
        "title": "動詞：起床、睡覺、回去",
        "intro": "今天是每週複習日。用三個動詞說出自己一天的作息。",
        "nos": [60, 62, 87],
        "task": "說出自己一天的作息三句。",
        "model": ("Je me lève. Je travaille. Je rentre et je dors.", "我起床。我工作。我回家然後睡覺。", "/ʒə mə lɛv ʒə tʁa.vaj ʒə ʁɑ̃tʁ e ʒə dɔʁ/", "熱 默 萊ㄨ。熱 特哈——外。熱 杭特赫 ㄟ 熱 豆赫。"),
        "reviewDay": True,
    },
    {
        "day": 22,
        "title": "動詞：說、說話、了解",
        "intro": "parler 是說話，dire 是說出某句話，comprendre 是了解。",
        "nos": [68, 66, 65],
        "task": "Je parle un peu français. Je ne comprends pas.",
        "model": ("Je parle un peu français. Je ne comprends pas.", "我會說一點法文。我不懂。", "/ʒə paʁl œ̃ pø fʁɑ̃.sɛ ʒə nə kɔ̃.pʁɑ̃ pa/", "熱 帕赫勒 安 珀 夫杭——誰。熱 訥 空——普杭 帕。"),
    },
    {
        "day": 23,
        "title": "動詞：喜歡、知道",
        "intro": "savoir 是知道事情，connaître 是認識人或地方。",
        "nos": [71, 72],
        "task": "J'aime la musique. Je ne sais pas.",
        "model": ("J'aime la musique. Je ne sais pas.", "我喜歡音樂。我不知道。", "/ʒɛm la my.zik ʒə nə sɛ pa/", "熱姆 拉 女——齊克。熱 訥 ㄙㄟ 帕。"),
    },
    {
        "day": 24,
        "title": "動詞：讀、寫、學習",
        "intro": "三個和學習有關的動詞。每天一點點就很好。",
        "nos": [67, 78, 83],
        "task": "J'étudie le français chaque jour.",
        "model": ("J'étudie le français chaque jour.", "我每天學法文。", "/ʒe.ty.di lə fʁɑ̃.sɛ ʃak ʒuʁ/", "誰——居——低 勒 夫杭——誰 夏克 如赫。"),
    },
    {
        "day": 25,
        "title": "動詞：買、用、搭乘",
        "intro": "出門、購物、搭車都會用到這三個動詞。",
        "nos": [80, 57, 85],
        "task": "Je prends le train.",
        "model": ("Je prends le train.", "我搭火車。", "/ʒə pʁɑ̃ lə tʁɛ̃/", "熱 普杭 勒 特漢。"),
    },
    {
        "day": 26,
        "title": "動詞：開始、結束、等待",
        "intro": "今天是每週複習日。先記開始、結束、等待，再回頭看舊字。",
        "nos": [82, 84, 76],
        "task": "用今天的一個動詞，加上以前學過的字，自己組一句。",
        "model": ("J'attends le train.", "我在等火車。", "/ʒa.tɑ̃ lə tʁɛ̃/", "熱——湯 勒 特漢。"),
        "reviewDay": True,
    },
    {
        "day": 27,
        "title": "動詞：見面、幫助、進入",
        "intro": "需要幫忙時，這句可以直接用。",
        "nos": [74, 69, 73],
        "task": "Vous pouvez m'aider, s'il vous plaît ?",
        "model": ("Vous pouvez m'aider, s'il vous plaît ?", "可以請您幫我嗎？", "/vu pu.ve mɛ.de sil vu plɛ/", "烏 普——ㄨㄟ 咩——爹，西勒 烏 普萊？"),
    },
    {
        "day": 28,
        "title": "動詞：送、穿、記得",
        "intro": "寄訊息、穿衣服、記得事情。",
        "nos": [63, 75, 77],
        "task": "J'envoie un message.",
        "model": ("J'envoie un message.", "我寄一則訊息。", "/ʒɑ̃.vwa œ̃ me.saʒ/", "讓——瓦 安 梅——薩日。"),
    },
    {
        "day": 29,
        "title": "動詞：其他",
        "intro": "變成、停止、覺得、聽到，以及和人說話。",
        "nos": [81, 79, 86, 59, 64],
        "task": "Je pense que c'est bien.",
        "model": ("Je pense que c'est bien.", "我覺得這樣很好。", "/ʒə pɑ̃s kə sɛ bjɛ̃/", "熱 龐斯 克 塞 邊。"),
    },
    {
        "day": 30,
        "title": "形容詞：感覺",
        "intro": "開心、累、忙、餓、難過。感覺可以直接說出來。",
        "nos": [88, 107, 120, 109, 101],
        "task": "Je suis fatigué. J'ai faim.",
        "model": ("Je suis fatigué. J'ai faim.", "我累了。我餓了。", "/ʒə sɥi fa.ti.ɡe ʒe fɛ̃/", "熱 隨 法——替——給。熱 凡。"),
    },
    {
        "day": 31,
        "title": "形容詞：評價",
        "intro": "好、有趣、簡單、困難、重要。",
        "nos": [113, 116, 104, 102, 112],
        "task": "C'est très intéressant !",
        "model": ("C'est très intéressant !", "這非常有趣！", "/sɛ tʁɛ.z‿ɛ̃.te.ʁɛ.sɑ̃/", "塞 特黑 臧——爹——黑——桑！"),
    },
    {
        "day": 32,
        "title": "形容詞：外觀",
        "intro": "大、小、漂亮、好看、新的。形容詞要跟著名詞變化。",
        "nos": [96, 98, 95, 111],
        "task": "C'est une belle photo.",
        "model": ("C'est une belle photo.", "這是一張漂亮的照片。", "/sɛ.t‿yn bɛl fo.to/", "塞 雲 貝勒 佛——豆。"),
    },
    {
        "day": 33,
        "title": "形容詞：其他",
        "intro": "貴、便宜、遠、近、熱、長。",
        "nos": [99, 97, 103, 105, 100, 93],
        "task": "C'est loin ?",
        "model": ("C'est loin ?", "很遠嗎？", "/sɛ lwɛ̃/", "塞 路安？"),
    },
    {
        "day": 34,
        "title": "形容詞：時間與比較",
        "intro": "不一樣、相似、第一、之前、之後、每一個。",
        "nos": [110, 118, 117, 119, 121, 115],
        "task": "la semaine prochaine",
        "model": ("La semaine prochaine, je travaille.", "下週我要工作。", "/la sə.mɛn pʁɔ.ʃɛn ʒə tʁa.vaj/", "拉 瑟——麥恩 普侯——謝恩，熱 特哈——外。"),
    },
    {
        "day": 35,
        "title": "名詞：家人朋友",
        "intro": "記名詞時連冠詞一起記。今天介紹家人。",
        "nos": [123, 125, 135, 137, 140, 130, 166, 155],
        "task": "Voici ma famille.",
        "model": ("Voici ma famille.", "這是我的家人。", "/vwa.si ma fa.mij/", "瓦——西 瑪 法——米伊。"),
    },
    {
        "day": 36,
        "title": "名詞：地方",
        "intro": "車站、機場、旅館、餐廳、商店、家。",
        "nos": [146, 165, 154, 152, 153, 132],
        "task": "Où est la gare ?",
        "model": ("Où est la gare ?", "車站在哪裡？", "/u ɛ la ɡaʁ/", "烏 艾 拉 嘎赫？"),
    },
    {
        "day": 37,
        "title": "名詞：交通與旅行",
        "intro": "車、火車、飛機、照片、電影。",
        "nos": [136, 131, 164, 142, 150],
        "task": "Je prends l'avion.",
        "model": ("Je prends l'avion.", "我搭飛機。", "/ʒə pʁɑ̃ la.vjɔ̃/", "熱 普杭 拉——維昂。"),
    },
    {
        "day": 38,
        "title": "名詞：日常",
        "intro": "時間、水、書、音樂、錢、訊息、廁所。",
        "nos": [151, 157, 163, 162, 149, 159, 161],
        "task": "Où sont les toilettes ?",
        "model": ("Où sont les toilettes ?", "廁所在哪裡？", "/u sɔ̃ le twa.lɛt/", "烏 松 雷 特瓦——萊特？"),
    },
    {
        "day": 39,
        "title": "副詞",
        "intro": "非常、一點、也、經常、也許、一起、只。",
        "nos": [167, 169, 168, 170, 171, 173, 172],
        "task": "Je parle un peu français.",
        "model": ("Je parle un peu français.", "我會說一點法文。", "/ʒə paʁl œ̃ pø fʁɑ̃.sɛ/", "熱 帕赫勒 安 珀 夫杭——誰。"),
    },
    {
        "day": 40,
        "title": "疑問詞",
        "intro": "什麼、怎麼、何時、哪裡、為什麼、誰、哪個、多少、幾點。",
        "nos": [180, 181, 182, 184, 186, 188, 190, 183, 187],
        "task": "Où est… ? C'est combien ?",
        "model": ("Où est la gare ? C'est combien ?", "車站在哪裡？這個多少錢？", "/u ɛ la ɡaʁ sɛ kɔ̃.bjɛ̃/", "烏 艾 拉 嘎赫？塞 空——邊？"),
    },
    {
        "day": 41,
        "title": "連接詞與前置詞",
        "intro": "和、或、但是、所以，以及 avec、pour、de、à、en。",
        "nos": [194, 191, 192, 193, 195, 196, 198, 197, 201, 204],
        "task": "Je vais à Paris avec ma famille. J'habite à Taïwan.",
        "model": ("Je vais à Paris avec ma famille. J'habite à Taïwan.", "我和家人去巴黎。我住在台灣。", "/ʒə vɛ.z‿a pa.ʁi a.vɛk ma fa.mij ʒa.bit a taj.wan/", "熱 維 札 帕——希 阿——ㄨㄟ克 瑪 法——米伊。熱——比特 阿 台灣。"),
    },
    {
        "day": 42,
        "title": "總複習＋自我介紹",
        "intro": "最後一天，把核心字收回來，用 30 秒做一段完整自我介紹。句子不完美也沒關係。",
        "nos": [12, 8, 9, 124, 10, 11],
        "task": "用 30 秒做一段完整自我介紹。",
        "model": (
            "Bonjour ! Je m'appelle Paul. Enchanté ! Je viens de Taïwan. Je suis taïwanais. Je travaille comme pharmacien dans une clinique. J'aime filmer et monter des vidéos. J'étudie le français.",
            "你好！我叫 Paul。很高興認識你！我來自台灣。我是台灣人。我在診所當藥師。我喜歡拍片和剪片。我正在學法文。",
            "/bɔ̃.ʒuʁ ʒə ma.pɛl pɔl/",
            "一段一段說，最後再連起來。",
        ),
        "reviewDay": True,
    },
]


def audio_name(speak: str) -> str:
    digest = hashlib.sha1(speak.strip().encode("utf-8")).hexdigest()[:12]
    return f"clip-{digest}.mp3"


def speak_from_french(fr: str) -> str:
    text = fr.strip().replace("’", "'")
    if "：" in text:
        left, right = text.split("：", 1)
        first = re.split(r"[/／；;]", right)[0].strip()
        text = f"{left.strip()}. {first}"
    text = re.sub(r"（[^）]*）", "", text)
    text = re.split(r"[；;]", text)[0]
    text = re.split(r"[/／]", text)[0]
    text = re.sub(r"[＋+].*$", "", text)
    text = text.replace("…", " ").replace("...", " ")
    text = re.sub(r"[\u4e00-\u9fff]+", "", text)
    text = re.sub(r"\s+", " ", text).strip(" .")
    return text or fr


def word_from_row(row: dict) -> dict:
    birthday = row["st"] == "待本人填寫"
    french = "填入你的生日" if birthday else row["fr"]
    speak = "" if birthday else speak_from_french(row["fr"])
    if row["no"] == 31:
        speak = "ça"
    zh = row["zh"]
    if zh.startswith("（"):
        zh = row["fr"]
    return {
        "id": f"w-{row['no']:03d}",
        "no": row["no"],
        "cat": row["cat"],
        "zh": zh,
        "french": french,
        "ipa": row.get("ipa") or "",
        "phonetic": row.get("pron") or "",
        "note": row.get("note") or "",
        "speak": speak,
        "audio": "" if birthday else audio_name(speak),
        "birthday": birthday,
    }


def main() -> None:
    rows = json.loads(ROWS.read_text(encoding="utf-8"))
    expr = json.loads(EXPR.read_text(encoding="utf-8"))
    by_no = {row["no"]: row for row in rows}
    words = [word_from_row(row) for row in rows]
    words_by_id = {word["id"]: word for word in words}

    extras_all = []
    lessons = []
    learned_ids: list[str] = []

    for plan in DAYS:
        day_words = []
        for no in plan["nos"]:
            day_words.append(words_by_id[f"w-{no:03d}"])
        for extra in plan.get("extras", []):
            item = {
                "id": extra["id"],
                "no": 0,
                "cat": "打招呼",
                "zh": extra["zh"],
                "french": extra["fr"],
                "ipa": extra["ipa"],
                "phonetic": extra["phonetic"],
                "note": extra["note"],
                "speak": extra["speak"],
                "audio": audio_name(extra["speak"]),
                "birthday": False,
            }
            extras_all.append(item)
            day_words.append(item)

        review_ids = []
        for no in plan.get("review_nos", []):
            review_ids.append(f"w-{no:03d}")
        if plan["day"] > 1 and not review_ids:
            review_ids = learned_ids[-4:]
        if plan.get("reviewDay"):
            review_ids = learned_ids[-8:] or learned_ids

        model_fr, model_zh, model_ipa, model_phonetic = plan["model"]
        speak = model_fr.replace("…", "").replace("...", "").strip(" .")
        if plan.get("birthday"):
            speak = "Mon anniversaire"
        lesson = {
            "day": plan["day"],
            "title": plan["title"],
            "intro": plan["intro"],
            "reviewDay": bool(plan.get("reviewDay")),
            "birthday": bool(plan.get("birthday")),
            "wordIds": [word["id"] for word in day_words],
            "reviewIds": review_ids,
            "task": plan["task"],
            "model": {
                "french": model_fr,
                "zh": model_zh,
                "ipa": model_ipa,
                "phonetic": model_phonetic,
                "speak": speak,
                "audio": audio_name(speak),
            },
        }
        lessons.append(lesson)
        for word in day_words:
            if word["id"] not in learned_ids and not word.get("birthday"):
                learned_ids.append(word["id"])

    expressions = []
    for index, item in enumerate(expr, 1):
        kind, zh, pattern, example, example_zh = item
        expressions.append(
            {
                "id": f"e-{index:02d}",
                "kind": kind,
                "zh": zh,
                "pattern": pattern,
                "example": example,
                "exampleZh": example_zh,
                "speak": example,
                "audio": audio_name(example),
            }
        )

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "vocabulary.json").write_text(
        json.dumps({"words": words, "extras": extras_all}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    (OUT / "lessons.json").write_text(json.dumps(lessons, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (OUT / "expressions.json").write_text(
        json.dumps(expressions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    speaks = []
    for word in words + extras_all:
        if word.get("speak"):
            speaks.append(word["speak"])
    for lesson in lessons:
        speaks.append(lesson["model"]["speak"])
    for item in expressions:
        speaks.append(item["speak"])
    unique = sorted(set(speaks))
    (OUT / "audio-manifest.json").write_text(
        json.dumps([{"speak": text, "audio": audio_name(text)} for text in unique], ensure_ascii=False, indent=2)
        + "\n",
        encoding="utf-8",
    )
    print(f"words {len(words)} extras {len(extras_all)} days {len(lessons)} expr {len(expressions)} clips {len(unique)}")


if __name__ == "__main__":
    main()

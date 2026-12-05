/**
 * Training questionnaires (docs/Quesnari in the backend repo), used by:
 *   - /training/questionnaire   — staff view, one box per questionnaire
 *   - /questionnaire-form       — public link (no login) where people answer
 *
 * `no` is the questionnaire's column in qc_questionnaire_responses (q1 … q10).
 * Never renumber an existing questionnaire: its saved answers live in that
 * column.
 *
 * The first four were copied from the Word files' text. The rest are one
 * illustrated picture each; their questions were typed in from the picture,
 * spelling kept as printed (some lines in the pictures are garbled) — except
 * Q5 Waste Management, whose garbled lines were rewritten to say what the
 * picture's icons show. Its printed picture is not shown, for that reason.
 *
 * Question pictures: Q6–Q10 are cut from their printed forms. Q1–Q5 have no
 * printed pictures, so they use free Pexels photos (pexels.com/license, no
 * attribution needed) in public/questionnaires/stock/, shared by topic.
 * Pexels photo IDs: audit 8293680, bin-lids 14755428, bins 2682683,
 * caution 4447137, checklist 8293635, cleaning 4099258, cleaning2 9462305,
 * compost 7512959, factory 5953794, factory2 5953716, glass 5244281,
 * handshake 6720535, handwash 3992952, ideas 39219950, nuts 15613811,
 * pigeons 2407721, recycle 10840656, security 18166929, supervisor 8278837,
 * teamwork 4480982, training 34046709, trash-gloves 9324308, truck 5876475,
 * visitor 7820326, warehouse 4483608.
 */

/** A question with its own options (when they differ from the section's). */
export interface QuestionWithOptions {
  text: string;
  options: string[];
}

export interface QuestionnaireSection {
  heading?: string;
  /** Options shared by every plain-text question in the section. */
  options?: string[];
  /** Picture per question (same order as `questions`), cut from the printed form. */
  images?: string[];
  questions: (string | QuestionWithOptions)[];
}

export interface Questionnaire {
  /** Column q<no> in qc_questionnaire_responses. */
  no: number;
  slug: string;
  /** The Word file's name. */
  title: string;
  /** Picture of the printed questionnaire, when the Word file is a picture. */
  image?: string;
  /** Pre/post-training evaluations: the person picks one, both are kept. */
  stages?: string[];
  /** Options end in "(1)" … "(4)": the chosen numbers add up to a total score. */
  scored?: boolean;
  /** Sections are for different staff (workers / security / terrace): answer one. */
  chooseSection?: boolean;
  sections: QuestionnaireSection[];
}

export const QUESTIONNAIRES: Questionnaire[] = 
[
  {
    "no": 1,
    "slug": "3l-cfpla-c3-f-03l-food-safety-culture-questionnaire-feedback-form",
    "title": "3l) CFPLA.C3.F.03l Food Safety Culture Questionnaire (feedback Form)",
    "scored": true,
    "sections": [
      {
        "options": [
          "Strongly Disagree (1) / बिल्कुल असहमत (1)",
          "Disagree (2) / असहमत (2)",
          "Agree (3) / सहमत (3)",
          "Strongly Agree (4) / बिल्कुल सहमत (4)"
        ],
        "questions": [
          "I believe food safety is a priority in my workplace. / मुझे विश्वास है कि खाद्य सुरक्षा मेरे कार्यस्थल में प्राथमिकता है।",
          "I feel confident in my knowledge of food safety practices. / मुझे खाद्य सुरक्षा प्रथाओं के बारे में आत्मविश्वास है।",
          "I receive regular training on food safety procedures. / मुझे खाद्य सुरक्षा प्रक्रियाओं पर नियमित प्रशिक्षण मिलता है।",
          "I feel comfortable reporting food safety concerns. / मुझे खाद्य सुरक्षा संबंधी चिंताओं की रिपोर्ट करने में सहजता है।",
          "Management supports a culture of food safety. / प्रबंधन खाद्य सुरक्षा की संस्कृति का समर्थन करता है।",
          "I understand the importance of personal hygiene in food safety. / मुझे खाद्य सुरक्षा में व्यक्तिगत स्वच्छता के महत्व की समझ है।",
          "My coworkers take food safety seriously. / मेरे सहकर्मी खाद्य सुरक्षा को गंभीरता से लेते हैं।",
          "I feel that my input on food safety is valued. / मुझे लगता है कि मेरी खाद्य सुरक्षा पर विचार किया जाता है।",
          "I regularly follow food safety protocols in my work. / मैं अपने काम में नियमित रूप से खाद्य सुरक्षा प्रोटोकॉल का पालन करता हूँ।",
          "I am aware of the food safety regulations relevant to my role. / मैं अपने भूमिका के लिए संबंधित खाद्य सुरक्षा नियमों से अवगत हूँ।",
          "I believe that my workplace conducts adequate food safety audits. / मुझे विश्वास है कि मेरा कार्यस्थल पर्याप्त खाद्य सुरक्षा ऑडिट करता है।",
          "I am encouraged to suggest improvements for food safety. / मुझे खाद्य सुरक्षा के लिए सुधार सुझाव देने के लिए प्रोत्साहित किया जाता है।",
          "I feel knowledgeable about the correct food storage practices. / मुझे सही खाद्य भंडारण प्रथाओं के बारे में जानकारी है।",
          "I know how to properly handle food allergens. / मुझे खाद्य एलर्जीन को ठीक से संभालने का ज्ञान है।",
          "I am aware of the procedures for cleaning and sanitizing work areas. / मुझे कार्य क्षेत्रों की सफाई और सैनिटाइजिंग की प्रक्रियाओं के बारे में जानकारी है।",
          "I feel that the organization promotes a culture of safety overall. / मुझे लगता है कि संगठन समग्र रूप से सुरक्षा की संस्कृति को बढ़ावा देता है।",
          "I am confident in tackling the food security crisis. / मुझे खाद्य सुरक्षा संकट से निपटने में आत्मविश्वास है।"
        ],
        "images": [
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/supervisor.jpg",
          "/questionnaires/stock/handshake.jpg",
          "/questionnaires/stock/handwash.jpg",
          "/questionnaires/stock/teamwork.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/factory.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/audit.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/warehouse.jpg",
          "/questionnaires/stock/nuts.jpg",
          "/questionnaires/stock/cleaning.jpg",
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/caution.jpg"
        ]
      }
    ]
  },
  {
    "no": 2,
    "slug": "3l-cfpla-c3-f-03l-food-safety-culture-questionnaire-new-workers-security",
    "title": "3l) CFPLA.C3.F.03l Food Safety Culture Questionnaire -NEW- WORKERS, SECURITY &",
    "scored": true,
    "chooseSection": true,
    "sections": [
      {
        "options": [
          "बिल्कुल नहीं (1)",
          "नहीं (2)",
          "हाँ (3)",
          "बिल्कुल हाँ (4)"
        ],
        "questions": [
          "मुझे लगता है कि हमारी कंपनी में साफ-सुथरा और सुरक्षित खाना बनाना सबसे ज़रूरी काम है।",
          "मुझे सुरक्षित खाना बनाने और संभालने के सही तरीकों की अच्छी जानकारी है।",
          "मुझे खाने की सुरक्षा और सफाई के बारे में समय-समय पर ट्रेनिंग मिलती है।",
          "अगर खाने की सुरक्षा में कोई गड़बड़ी दिखे, तो मैं बिना डरे अपने सुपरवाइज़र को बता सकता हूँ।",
          "कंपनी के बड़े अधिकारी (Management) साफ-सफाई और खाने की सुरक्षा में पूरा साथ देते हैं।",
          "मैं समझता हूँ कि काम के समय हाथ धोना, हेयरनेट, ग्लव्स और साफ कपड़े पहनना कितना ज़रूरी है।",
          "मेरे साथ काम करने वाले लोग भी सफाई और खाने की सुरक्षा का पूरा ध्यान रखते हैं।",
          "खाने की सुरक्षा को लेकर मेरी बात और सुझाव को यहाँ सुना और समझा जाता है।",
          "मैं रोज़ अपने काम में कंपनी के सभी सफाई और सुरक्षा नियमों का पालन करता हूँ।",
          "मुझे अपने काम से जुड़े खाने की सुरक्षा के सभी नियम अच्छी तरह पता हैं।",
          "मुझे लगता है कि हमारी कंपनी में सफाई और सुरक्षा की सही तरीके से जाँच (ऑडिट) होती है।",
          "खाने की सुरक्षा को और बेहतर बनाने के लिए मुझे अपने सुझाव देने के लिए कहा जाता है।",
          "मुझे पता है कि कच्चे माल (Raw Material) और तैयार माल को सही जगह और सही तरीके से कैसे रखना है।",
          "मुझे पता है कि एलर्जी करने वाली चीज़ों (जैसे मूंगफली, बादाम, दूध आदि) को अलग और सावधानी से कैसे रखना है।",
          "मुझे अपने काम की जगह और मशीनों को साफ करने व सैनिटाइज़ करने का सही तरीका पता है।",
          "मुझे लगता है कि हमारी कंपनी हर काम में सुरक्षा को सबसे आगे रखती है।",
          "अगर खाने में कोई मिलावट, गंदगी या नुकसान की समस्या आए, तो मुझे पता है कि तुरंत क्या करना है।"
        ],
        "heading": "1. वर्कर्स के लिए (Workers)",
        "images": [
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/supervisor.jpg",
          "/questionnaires/stock/handshake.jpg",
          "/questionnaires/stock/handwash.jpg",
          "/questionnaires/stock/teamwork.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/factory.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/audit.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/warehouse.jpg",
          "/questionnaires/stock/nuts.jpg",
          "/questionnaires/stock/cleaning.jpg",
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/caution.jpg"
        ]
      },
      {
        "heading": "2. सिक्योरिटी स्टाफ के लिए (Security Staff – Main Gate & Premises)",
        "options": [
          "बिल्कुल नहीं (1)",
          "नहीं (2)",
          "हाँ (3)",
          "बिल्कुल हाँ (4)"
        ],
        "questions": [
          "मुझे लगता है कि कंपनी में खाने के सामान और फैक्ट्री की सुरक्षा सबसे ज़रूरी काम है।",
          "मुझे गेट पर सामान, गाड़ियों और आने-जाने वालों की सुरक्षा जाँच की सही जानकारी है।",
          "मुझे कंपनी की सुरक्षा और फूड सेफ्टी (Food Defense) के नियमों पर समय-समय पर ट्रेनिंग मिलती है।",
          "अगर कोई अनजान व्यक्ति या संदिग्ध चीज़ दिखे, तो मैं बिना हिचकिचाए तुरंत रिपोर्ट कर सकता हूँ।",
          "कंपनी का मैनेजमेंट गेट और फैक्ट्री की सुरक्षा के नियमों को मानने में पूरा साथ देता है।",
          "मैं समझता हूँ कि ड्यूटी के दौरान खुद की सफाई और बाहर के लोगों की साफ-सफाई जाँचना कितना ज़रूरी है।",
          "मेरे साथ के अन्य सिक्योरिटी गार्ड भी फैक्ट्री और खाने की सुरक्षा को गंभीरता से लेते हैं।",
          "सुरक्षा से जुड़े मेरे सुझावों और बातों को यहाँ महत्व दिया जाता है।",
          "मैं रोज़ विज़िटर एंट्री, गाड़ी की जाँच और गेट बंद रखने के सभी नियमों का पालन करता हूँ।",
          "मुझे अपनी ड्यूटी से जुड़े खाने की सुरक्षा (जैसे अंदर तंबाकू, काँच या बाहरी खाना न जाने देना) के नियम पता हैं।",
          "मुझे लगता है कि हमारी कंपनी में सुरक्षा और गेट के नियमों की सही जाँच (ऑडिट) होती है।",
          "फैक्ट्री की सुरक्षा को और बेहतर बनाने के लिए मुझे अपने सुझाव देने के लिए प्रोत्साहित किया जाता है।",
          "मुझे पता है कि आने-जाने वाले माल की गाड़ियों को साफ और सुरक्षित तरीके से कैसे चेक करना है।",
          "मुझे पता है कि बाहर से आने वाले किसी भी खाने या संदिग्ध सामान को प्रोडक्शन एरिया में नहीं जाने देना है।",
          "मुझे गेट एरिया और सिक्योरिटी केबिन को साफ-सुथरा रखने के नियमों की जानकारी है।",
          "मुझे लगता है कि हमारी कंपनी पूरी फैक्ट्री में सुरक्षा का अच्छा माहौल बनाती है।",
          "अगर कोई अनजान व्यक्ति घुसने की कोशिश करे या कोई खतरा (Food Security Crisis) आए, तो मैं उससे निपटने के लिए तैयार हूँ।"
        ],
        "images": [
          "/questionnaires/stock/security.jpg",
          "/questionnaires/stock/truck.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/security.jpg",
          "/questionnaires/stock/handshake.jpg",
          "/questionnaires/stock/handwash.jpg",
          "/questionnaires/stock/teamwork.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/visitor.jpg",
          "/questionnaires/stock/glass.jpg",
          "/questionnaires/stock/audit.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/truck.jpg",
          "/questionnaires/stock/caution.jpg",
          "/questionnaires/stock/cleaning.jpg",
          "/questionnaires/stock/security.jpg",
          "/questionnaires/stock/caution.jpg"
        ]
      },
      {
        "heading": "3. टेरेस स्टाफ के लिए (Terrace Area Staff)",
        "options": [
          "बिल्कुल नहीं (1)",
          "नहीं (2)",
          "हाँ (3)",
          "बिल्कुल हाँ (4)"
        ],
        "questions": [
          "मुझे लगता है कि टेरेस एरिया में भी साफ-सफाई और खाने की सुरक्षा सबसे ज़रूरी काम है।",
          "मुझे टेरेस पर काम करते समय खाने की सुरक्षा के सही तरीकों की अच्छी जानकारी है।",
          "मुझे खाने की सुरक्षा और सफाई के नियमों पर नियमित ट्रेनिंग मिलती है।",
          "अगर टेरेस पर कोई गंदगी, कीड़े-मकोड़े या मशीन में खराबी दिखे, तो मैं आसानी से रिपोर्ट कर सकता हूँ।",
          "मैनेजमेंट टेरेस एरिया में सफाई और खाने की सुरक्षा बनाए रखने में पूरा सहयोग देता है।",
          "मैं समझता हूँ कि काम से पहले हाथ धोना और साफ यूनिफॉर्म, कैप व मास्क पहनना कितना ज़रूरी है।",
          "टेरेस पर मेरे साथ काम करने वाले सभी लोग सफाई और सुरक्षा का पूरा ध्यान रखते हैं।",
          "खाने की सुरक्षा को लेकर मेरे सुझावों को यहाँ सुना और माना जाता है।",
          "मैं रोज़ अपने काम में कंपनी के सभी सफाई और सुरक्षा नियमों का पालन करता हूँ।",
          "मुझे अपने काम से जुड़े नियम (जैसे दरवाज़े/जाली बंद रखना, धूल और पक्षियों से बचाव) अच्छी तरह पता हैं।",
          "मुझे लगता है कि कंपनी टेरेस एरिया की सफाई और सुरक्षा की सही तरीके से जाँच (ऑडिट) करती है।",
          "खाने की सुरक्षा को और बेहतर बनाने के लिए मुझे अपने विचार बताने के लिए कहा जाता है।",
          "मुझे पता है कि टेरेस पर सामान, पैकिंग मटेरियल और कच्चे माल को ढँककर व सही तरीके से कैसे रखना है।",
          "मुझे पता है कि एलर्जी वाले सामान (जैसे नट्स/ड्राई फ्रूट्स) को अलग रखकर कैसे संभालना है।",
          "मुझे टेरेस के काम की जगह, रोस्टर/मशीन और पानी की टंकी के आसपास की सफाई का सही तरीका पता है।",
          "मुझे लगता है कि हमारी कंपनी हर जगह सुरक्षा और सफाई को बढ़ावा देती है।",
          "अगर खाने की सुरक्षा से जुड़ी कोई अचानक समस्या या गड़बड़ी आए, तो मुझे पता है कि तुरंत किसे बताना और क्या करना है।"
        ],
        "images": [
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/supervisor.jpg",
          "/questionnaires/stock/handshake.jpg",
          "/questionnaires/stock/handwash.jpg",
          "/questionnaires/stock/teamwork.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/factory.jpg",
          "/questionnaires/stock/pigeons.jpg",
          "/questionnaires/stock/audit.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/warehouse.jpg",
          "/questionnaires/stock/nuts.jpg",
          "/questionnaires/stock/cleaning2.jpg",
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/caution.jpg"
        ]
      }
    ]
  },
  {
    "no": 3,
    "slug": "3l-cfpla-c3-f-03l-food-safety-culture-questionnaire-new-workers",
    "title": "3l) CFPLA.C3.F.03l Food Safety Culture Questionnaire -NEW- WORKERS",
    "scored": true,
    "sections": [
      {
        "options": [
          "बिल्कुल नहीं (1)",
          "नहीं (2)",
          "हाँ (3)",
          "बिल्कुल हाँ (4)"
        ],
        "questions": [
          "मुझे लगता है कि हमारी कंपनी में साफ-सुथरा और सुरक्षित खाना बनाना सबसे ज़रूरी काम है।",
          "मुझे सुरक्षित खाना बनाने और संभालने के सही तरीकों की अच्छी जानकारी है।",
          "मुझे खाने की सुरक्षा और सफाई के बारे में समय-समय पर ट्रेनिंग मिलती है।",
          "अगर खाने की सुरक्षा में कोई गड़बड़ी दिखे, तो मैं बिना डरे अपने सुपरवाइज़र को बता सकता हूँ।",
          "कंपनी के बड़े अधिकारी (Management) साफ-सफाई और खाने की सुरक्षा में पूरा साथ देते हैं।",
          "मैं समझता हूँ कि काम के समय हाथ धोना, हेयरनेट, ग्लव्स और साफ कपड़े पहनना कितना ज़रूरी है।",
          "मेरे साथ काम करने वाले लोग भी सफाई और खाने की सुरक्षा का पूरा ध्यान रखते हैं।",
          "खाने की सुरक्षा को लेकर मेरी बात और सुझाव को यहाँ सुना और समझा जाता है।",
          "मैं रोज़ अपने काम में कंपनी के सभी सफाई और सुरक्षा नियमों का पालन करता हूँ।",
          "मुझे अपने काम से जुड़े खाने की सुरक्षा के सभी नियम अच्छी तरह पता हैं।",
          "मुझे लगता है कि हमारी कंपनी में सफाई और सुरक्षा की सही तरीके से जाँच (ऑडिट) होती है।",
          "खाने की सुरक्षा को और बेहतर बनाने के लिए मुझे अपने सुझाव देने के लिए कहा जाता है।",
          "मुझे पता है कि कच्चे माल (Raw Material) और तैयार माल को सही जगह और सही तरीके से कैसे रखना है।",
          "मुझे पता है कि एलर्जी करने वाली चीज़ों (जैसे मूंगफली, बादाम, दूध आदि) को अलग और सावधानी से कैसे रखना है।",
          "मुझे अपने काम की जगह और मशीनों को साफ करने व सैनिटाइज़ करने का सही तरीका पता है।",
          "मुझे लगता है कि हमारी कंपनी हर काम में सुरक्षा को सबसे आगे रखती है।",
          "अगर खाने में कोई मिलावट, गंदगी या नुकसान की समस्या आए, तो मुझे पता है कि तुरंत क्या करना है।"
        ],
        "images": [
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/supervisor.jpg",
          "/questionnaires/stock/handshake.jpg",
          "/questionnaires/stock/handwash.jpg",
          "/questionnaires/stock/teamwork.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/factory.jpg",
          "/questionnaires/stock/checklist.jpg",
          "/questionnaires/stock/audit.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/warehouse.jpg",
          "/questionnaires/stock/nuts.jpg",
          "/questionnaires/stock/cleaning.jpg",
          "/questionnaires/stock/factory2.jpg",
          "/questionnaires/stock/caution.jpg"
        ]
      }
    ]
  },
  {
    "no": 4,
    "slug": "3l-cfpla-c3-f-03l-food-safety-culture-questionnaire-new-security",
    "title": "3l) CFPLA.C3.F.03l Food Safety Culture Questionnaire -NEW-SECURITY",
    "scored": true,
    "sections": [
      {
        "heading": "सिक्योरिटी स्टाफ के लिए (Security Staff )",
        "options": [
          "बिल्कुल नहीं (1)",
          "नहीं (2)",
          "हाँ (3)",
          "बिल्कुल हाँ (4)"
        ],
        "questions": [
          "मुझे लगता है कि कंपनी में खाने के सामान और फैक्ट्री की सुरक्षा सबसे ज़रूरी काम है।",
          "मुझे गेट पर सामान, गाड़ियों और आने-जाने वालों की सुरक्षा जाँच की सही जानकारी है।",
          "मुझे कंपनी की सुरक्षा और फूड सेफ्टी (Food Defense) के नियमों पर समय-समय पर ट्रेनिंग मिलती है।",
          "अगर कोई अनजान व्यक्ति या संदिग्ध चीज़ दिखे, तो मैं बिना हिचकिचाए तुरंत रिपोर्ट कर सकता हूँ।",
          "कंपनी का मैनेजमेंट गेट और फैक्ट्री की सुरक्षा के नियमों को मानने में पूरा साथ देता है।",
          "मैं समझता हूँ कि ड्यूटी के दौरान खुद की सफाई और बाहर के लोगों की साफ-सफाई जाँचना कितना ज़रूरी है।",
          "मेरे साथ के अन्य सिक्योरिटी गार्ड भी फैक्ट्री और खाने की सुरक्षा को गंभीरता से लेते हैं।",
          "सुरक्षा से जुड़े मेरे सुझावों और बातों को यहाँ महत्व दिया जाता है।",
          "मैं रोज़ विज़िटर एंट्री, गाड़ी की जाँच और गेट बंद रखने के सभी नियमों का पालन करता हूँ।",
          "मुझे अपनी ड्यूटी से जुड़े खाने की सुरक्षा (जैसे अंदर तंबाकू, काँच या बाहरी खाना न जाने देना) के नियम पता हैं।",
          "मुझे लगता है कि हमारी कंपनी में सुरक्षा और गेट के नियमों की सही जाँच (ऑडिट) होती है।",
          "फैक्ट्री की सुरक्षा को और बेहतर बनाने के लिए मुझे अपने सुझाव देने के लिए प्रोत्साहित किया जाता है।",
          "मुझे पता है कि आने-जाने वाले माल की गाड़ियों को साफ और सुरक्षित तरीके से कैसे चेक करना है।",
          "मुझे पता है कि बाहर से आने वाले किसी भी खाने या संदिग्ध सामान को प्रोडक्शन एरिया में नहीं जाने देना है।",
          "मुझे गेट एरिया और सिक्योरिटी केबिन को साफ-सुथरा रखने के नियमों की जानकारी है।",
          "मुझे लगता है कि हमारी कंपनी पूरी फैक्ट्री में सुरक्षा का अच्छा माहौल बनाती है।",
          "अगर कोई अनजान व्यक्ति घुसने की कोशिश करे या कोई खतरा (Food Security Crisis) आए, तो मैं उससे निपटने के लिए तैयार हूँ।"
        ],
        "images": [
          "/questionnaires/stock/security.jpg",
          "/questionnaires/stock/truck.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/security.jpg",
          "/questionnaires/stock/handshake.jpg",
          "/questionnaires/stock/handwash.jpg",
          "/questionnaires/stock/teamwork.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/visitor.jpg",
          "/questionnaires/stock/glass.jpg",
          "/questionnaires/stock/audit.jpg",
          "/questionnaires/stock/ideas.jpg",
          "/questionnaires/stock/truck.jpg",
          "/questionnaires/stock/caution.jpg",
          "/questionnaires/stock/cleaning.jpg",
          "/questionnaires/stock/security.jpg",
          "/questionnaires/stock/caution.jpg"
        ]
      }
    ]
  },
  {
    "no": 5,
    "slug": "waste-management",
    "title": "Waste Management",
    "stages": [
      "पूर्व-प्रशिक्षण मूल्यांकन (Before Training)",
      "प्रशिक्षण के बाद मूल्यांकन (After Training)"
    ],
    "sections": [
      {
        "options": [
          "हाँ (Yes)",
          "नहीं (No)"
        ],
        "questions": [
          "क्या आप जानते हैं कि कचरा प्रबंधन (Waste Management) क्या है और यह खाद्य सुरक्षा के लिए क्यों ज़रूरी है?",
          "क्या आपको कचरा प्रबंधन का प्रशिक्षण मिला है और आप इसके नियम जानते हैं?",
          "क्या आप दोबारा उपयोग होने वाले (Recyclable) कचरे को अलग करके रिसाइक्लिंग के लिए भेजते हैं?",
          "क्या आप बायोडिग्रेडेबल और नॉन-बायोडिग्रेडेबल कचरे की पहचान कर सकते हैं?",
          "क्या आप गीले/जैविक कचरे (जैसे छिलके, खराब माल) को तय जगह या कम्पोस्ट में डालते हैं?",
          "क्या आप जानते हैं कि किस रंग के डस्टबिन में कौन-सा कचरा डालना है (Color Coding)?",
          "क्या आप कचरा हमेशा सही डस्टबिन में ही डालते हैं, इधर-उधर नहीं फेंकते?",
          "क्या आप कचरे (जैसे वेस्ट और छिलकों) को ढके हुए डिब्बे में इकट्ठा करते हैं ताकि कीड़े-मकोड़े न आएँ?",
          "क्या आप कचरा उठाते और संभालते समय दस्ताने (Gloves) पहनने के नियम का पालन करते हैं?",
          "क्या आप डस्टबिन का ढक्कन हमेशा बंद रखते हैं?",
          "क्या आप बायोडिग्रेडेबल (जैसे भोजन अवशेष) और नॉन-बायोडिग्रेडेबल (जैसे प्लास्टिक, दस्ताने) कचरे को अलग-अलग डिब्बों में डालते हैं?",
          "क्या आप कचरा प्रबंधन में 3R (Reduce, Reuse, Recycle) का महत्व समझते हैं?",
          "क्या आप कचरे के डिब्बों को नियमित रूप से खाली करने और साफ करने की तय प्रक्रिया का पालन करते हैं?",
          "क्या आप खतरनाक कचरे (जैसे टूटा हुआ काँच, केमिकल के डिब्बे) को फेंकने की अलग प्रक्रिया का पालन करते हैं?",
          "क्या आप जानते हैं कि टूटे हुए काँच या धातु के टुकड़े (भौतिक खतरे) दिखने पर तुरंत किसे और कैसे सूचित करना है?"
        ],
        "images": [
          "/questionnaires/stock/bins.jpg",
          "/questionnaires/stock/training.jpg",
          "/questionnaires/stock/recycle.jpg",
          "/questionnaires/stock/compost.jpg",
          "/questionnaires/stock/compost.jpg",
          "/questionnaires/stock/bins.jpg",
          "/questionnaires/stock/recycle.jpg",
          "/questionnaires/stock/bin-lids.jpg",
          "/questionnaires/stock/trash-gloves.jpg",
          "/questionnaires/stock/bin-lids.jpg",
          "/questionnaires/stock/bins.jpg",
          "/questionnaires/stock/recycle.jpg",
          "/questionnaires/stock/cleaning.jpg",
          "/questionnaires/stock/glass.jpg",
          "/questionnaires/stock/supervisor.jpg"
        ]
      }
    ]
  },
  {
    "no": 6,
    "slug": "food-safety-culture-hindi-questionare",
    "title": "FOOD SAFETY CULTURE -HINDI-QUESTIONARE",
    "image": "/questionnaires/food-safety-culture-hindi.jpg",
    "sections": [
      {
        "images": [
          "/questionnaires/food-safety-culture-hindi/q1.jpg",
          "/questionnaires/food-safety-culture-hindi/q2.jpg",
          "/questionnaires/food-safety-culture-hindi/q3.jpg",
          "/questionnaires/food-safety-culture-hindi/q4.jpg",
          "/questionnaires/food-safety-culture-hindi/q5.jpg",
          "/questionnaires/food-safety-culture-hindi/q6.jpg"
        ],
        "options": [
          "हाँ (Yes)",
          "नहीं (No)",
          "पता नहीं (Don't Know)"
        ],
        "questions": [
          "जब आप बीमार महसूस करते हैं (जैसे: दस्त, उल्टी, बुखार), क्या आप तुरंत अपने सुपरवाइज़र को सूचित करते हैं?",
          "क्या आप काम शुरू करने से पहले और शौचालय का उपयोग करने के बाद, नियमित रूप से अपने हाथ धोते हैं?",
          "क्या आप खाद्य सुरक्षा प्रशिक्षण में नियमित रूप से भाग लेते हैं?",
          "आपको क्या लगता है, क्या कंपनी में सभी कर्मचारी खाद्य सुरक्षा को गंभीरता से लेते हैं?",
          "क्या आपको लगता है कि खाद्य सुरक्षा को गंभीरता से लेना हम सभी की ज़िम्मेदारी है?",
          "क्या आपको लगता है कि कंपनी में सही और उपयोगी खाद्य सुरक्षा प्रशिक्षण दिया जाता है?"
        ]
      }
    ]
  },
  {
    "no": 7,
    "slug": "ghp-gmp-hindi-questionare",
    "title": "GHP & GMP -HINDI-QUESTIONARE",
    "image": "/questionnaires/ghp-gmp-hindi.jpg",
    "stages": [
      "पूर्व-प्रशिक्षण मूल्यांकन (Before Training)",
      "प्रशिक्षण के बाद मूल्यांकन (After Training)"
    ],
    "sections": [
      {
        "images": [
          "/questionnaires/ghp-gmp-hindi/q1.jpg",
          "/questionnaires/ghp-gmp-hindi/q2.jpg",
          "/questionnaires/ghp-gmp-hindi/q3.jpg",
          "/questionnaires/ghp-gmp-hindi/q4.jpg",
          "/questionnaires/ghp-gmp-hindi/q5.jpg",
          "/questionnaires/ghp-gmp-hindi/q6.jpg",
          "/questionnaires/ghp-gmp-hindi/q7.jpg",
          "/questionnaires/ghp-gmp-hindi/q8.jpg",
          "/questionnaires/ghp-gmp-hindi/q9.jpg",
          "/questionnaires/ghp-gmp-hindi/q10.jpg"
        ],
        "heading": "खाद्य सुरक्षा और स्वच्छता प्रशिक्षण मूल्यांकन",
        "options": [
          "हाँ (✓)",
          "नहीं (✗)"
        ],
        "questions": [
          "क्या आप उत्पादन क्षेत्र में प्रवेश करने से पहले अपने हाथ पानी, साबुन और सॅनिटायझर से धोते हैं?",
          "क्या आप उत्पादन क्षेत्र में प्रवेश करने से पहले सभी प्रोटेक्टिह गाऊनिंग पहनते हैं?",
          "क्या आप खाद्य सामग्री को सीधे फर्श पर रखते हैं?",
          "क्या हेयरनेट पहनते समय आपको अपने कान ढकने चाहिये?",
          "क्या प्रोसेसिंग एरिया में पर्सनल जूते पहनना ठीक है?",
          "क्या सामग्री को दीवार से 6 इचं की दुरी पर रखना चाहिये?",
          "क्या आप हर प्रोडक्ट चेंज होणे के बाद अपने ग्लोव्हस बदलते हैं?",
          "क्या उत्पादन क्षेत्र में पानी की बोतलें रखनी चाहिये?",
          "क्या लंच करते समय और वॉशरूम जाते समय एप्रन पहनना ठीक है?",
          "क्या किसी प्रकार कि प्रक्रिया शुरु करने से पहले प्रोसेसिंग लाइन/उपकरण को साफ करने की आवश्यकता है?"
        ]
      }
    ]
  },
  {
    "no": 8,
    "slug": "haccp-hindi-questionare",
    "title": "HACCP -HINDI-QUESTIONARE",
    "image": "/questionnaires/haccp-hindi.jpg",
    "sections": [
      {
        "images": [
          "/questionnaires/haccp-hindi/q1.jpg",
          "/questionnaires/haccp-hindi/q2.jpg",
          "/questionnaires/haccp-hindi/q3.jpg",
          "/questionnaires/haccp-hindi/q4.jpg",
          "/questionnaires/haccp-hindi/q5.jpg",
          "/questionnaires/haccp-hindi/q6.jpg",
          "/questionnaires/haccp-hindi/q7.jpg",
          "/questionnaires/haccp-hindi/q8.jpg",
          "/questionnaires/haccp-hindi/q9.jpg",
          "/questionnaires/haccp-hindi/q10.jpg"
        ],
        "options": [
          "हाँ (Yes)",
          "नहीं (No)",
          "पता नहीं (Don't Know)"
        ],
        "questions": [
          "क्या आप उत्पादन शुरू करने से पहले और तय समय पर टेस्ट पीस (Fe, Non-Fe, SS) से मेटल डिटेक्टर की जाँच करते हैं और तैयार माल को इससे गुज़ारते हैं?",
          "यदि मेटल डिटेक्टर में अलार्म बजता है या मशीन बंद हो जाती है, तो क्या आप तुरंत लाइन रोककर, पिछली सही जाँच के बाद बने माल को अलग (Hold) करते हैं और सीनियर को बताते हैं?",
          "क्या धातु, काँच, सख्त प्लास्टिक और लकड़ी के टुकड़े भोजन को खराब करने वाले भौतिक खतरे (Physical Hazards) हैं?",
          "सीड्स/ड्राई फ्रूट सॉर्टिंग के दौरान यदि छलनी (सीव) फटी दिखे या मैग्नेट पर लोहे के कण चिपके मिलें, तो क्या बिना साफ किए और सीनियर को बताए मशीन चलाते रहना ठीक है?",
          "क्या रोस्ट किए हुए उत्पाद को नमी और फफूंद से बचाने के लिए अच्छी तरह ठंडा करने के बाद ही पैक करना चाहिए?",
          "यदि लाइन पर मूंगफली, काजू, बादाम या तिल जैसा एलर्जन माल गिर जाए, तो क्या बिना एलर्जन सफाई किए तुरंत दूसरा बैच चलाया जा सकता है?",
          "क्या सफाई के केमिकल या लुब्रिकेंट उत्पादन क्षेत्र में खुले कच्चे माल या पैकिंग पाउच के पास रखे जा सकते हैं?",
          "यदि उत्पादन क्षेत्र में कोई काँच या सख्त प्लास्टिक टूट जाए, तो क्या तुरंत काम रोककर खुले माल को अलग करना और सीनियर को सूचित करना ज़रूरी है?",
          "यदि आपको बुखार, दस्त, हाथ में कटा/संक्रमित घाव हो या आपने घड़ी/अंगूठी पहनी हो, तो क्या उत्पादन क्षेत्र में काम करना अनुमत है?",
          "क्या उत्पादन क्षेत्र में आने से पहले हाथ धोना, पैकेट की सील/बैच कोड जाँचना और किसी अनजान व्यक्ति या असुरक्षित कार्य की सूचना सीनियर को देना आपकी ज़िम्मेदारी है?"
        ]
      }
    ]
  },
  {
    "no": 9,
    "slug": "labelling-hindi-questionare",
    "title": "LABELLING -HINDI-QUESTIONARE",
    "image": "/questionnaires/labelling-hindi.jpg",
    "sections": [
      {
        "images": [
          "/questionnaires/labelling-hindi/q1.jpg",
          "/questionnaires/labelling-hindi/q2.jpg",
          "/questionnaires/labelling-hindi/q3.jpg",
          "/questionnaires/labelling-hindi/q4.jpg",
          "/questionnaires/labelling-hindi/q5.jpg",
          "/questionnaires/labelling-hindi/q6.jpg",
          "/questionnaires/labelling-hindi/q7.jpg"
        ],
        "heading": "खाद्य सुरक्षा और लेबलिंग मूल्यांकन (श्रमिक मूल्यांकन क्विज)",
        "questions": [
          {
            "text": "FSS विनियम के अनुसार, पैकेज के सामने-सी घोषणाएं अनिवार्य है?",
            "options": [
              "उत्पाद का नाम (A)",
              "वेजी/नॉन-वेजी लोगो (B)",
              "A और B दोनों (C)",
              "ब्रांड का नाम (D)"
            ]
          },
          {
            "text": "लेबेबलिंग के अनुसार, PDP का क्या मतलब है?",
            "options": [
              "मुख्य प्रदर्शन पैनल (A)",
              "मुख्व डिजाइन पैरामीटर (B)",
              "मुख्व डिजाइन पैनल (C)",
              "मुख्व प्रदर्शन पैरामीटर (C)",
              "मुख्व प्रदर्शन पैरामीटर (D)"
            ]
          },
          {
            "text": "अदि उत्पाद का शुद्ध वजन 1 किलोग्राम और MRP ₹1000 है, तो USP क्या होगा?",
            "options": [
              "₹1000.00 (A)",
              "₹100.00 (B)",
              "पानी (A)",
              "चीज काजू (C)"
            ]
          },
          {
            "text": "मूल देश (Country of Origin) कहाँ लागू होता है",
            "options": [
              "आयातित उत्पाद (A)",
              "आयातित और पैक किए गए उत्पाद (B)",
              "आयातित और संसाधित उत्पाद (C)"
            ]
          },
          {
            "text": "पैकर पर किसके कस्टमर केयर विवरण अनिवार्य रूप से अल्लिखित होने चाहिए?",
            "options": [
              "विपणनकर्ता (A)",
              "निर्माता और विपणनकर्ता (B)",
              "निर्माता (C)",
              "आयातक (D)"
            ]
          },
          {
            "text": "प्लास्टिक अपशिए प्रवंधन नियम के अनुसार कौन-सी घोषणाएं अनिवार्य है?",
            "options": [
              "पैकेजिंग सामग्री निर्माता CPCB पंजीकरण संख्या (A)",
              "पैकेजिंग समग्री निर्माता का नाम और CPCB पंजीकरण संख्या (B)",
              "निर्माता और बैकर (C)",
              "आयातक (D)"
            ]
          },
          {
            "text": "प्रदूषण नियंत्रण बोर्ड के अनुसार, प्लास्टिक की न्यूनतम मोटाई कितनी आवश्यक है?",
            "options": [
              "50 माइक्रोन (A)",
              "55 माइक्रोन (B)",
              "45 माइक्रोन (C)",
              "60 मिमी (D)"
            ]
          }
        ]
      }
    ]
  },
  {
    "no": 10,
    "slug": "allergen-questionare-hindi",
    "title": "allergen-questionare-HINDI",
    "image": "/questionnaires/allergen-hindi.jpg",
    "stages": [
      "पूर्व मूल्यांकन (Pre-Assessment)",
      "प्रशिक्षण के बाद मूल्यांकन (Post-Assessment)"
    ],
    "sections": [
      {
        "images": [
          "/questionnaires/allergen-hindi/q1.jpg",
          "/questionnaires/allergen-hindi/q2.jpg",
          "/questionnaires/allergen-hindi/q3.jpg",
          "/questionnaires/allergen-hindi/q4.jpg",
          "/questionnaires/allergen-hindi/q5.jpg",
          "/questionnaires/allergen-hindi/q6.jpg",
          "/questionnaires/allergen-hindi/q7.jpg",
          "/questionnaires/allergen-hindi/q8.jpg",
          "/questionnaires/allergen-hindi/q9.jpg",
          "/questionnaires/allergen-hindi/q10.jpg",
          "/questionnaires/allergen-hindi/q11.jpg"
        ],
        "options": [
          "हां (Yes)",
          "नहीं (No)"
        ],
        "questions": [
          "क्या पिस्ता एक एलर्जेन है?",
          "क्या अपने कैपनी कि एलर्जी नीती पही हुई है?",
          "क्या एलर्जी एक गंभीर स्वास्त्रा समस्या शो सकती है?",
          "क्या आप एलर्जेन उाचन प्रातेक बदलार्व के बाद बक़्म्मकें में वन आले वाने उपारी कभी गाा की पनी +साबून + सनिटीइार इडवशानगाग से साफ करते है?",
          "क्या चीज़ सीज़तनंग होता है?",
          "क्या एक ही सोटिंग टेबल पर बदाम खर्जुर को खर्जुर आये साथ प्रोसेस करना ठीक है?",
          "क्या आरि दार एलर्जेन बदलाव के बाद निन्चि गल्ल्स बढतते है?",
          "क्या आप जानते हैं कि कंम्नी का एलर्जेन प्रबंचित्र (Allergen Map) कहां रखा है?",
          "क्या आप एलर्जेन जोनिंग (Zoning (Allergen Zoning) के लिए विशिष्ट सफाई प्रोटोकल का पालन करते है?",
          "क्या आप आने ले कच्चे माल के लेबल पर एलर्जेन घोषणा वो जाँच करते है?",
          "क्या आप उत्पाद के आकस्मिक एलर्जेन संदूधण (Allergen Cross-Contamination) के संकतों को जाँच करते है?"
        ]
      }
    ]
  }
];

/** One question with its options resolved. */
export function questionOf(section: QuestionnaireSection, q: string | QuestionWithOptions): QuestionWithOptions {
  return typeof q === "string" ? { text: q, options: section.options ?? [] } : q;
}

export function questionCount(q: Questionnaire): number {
  return q.sections.reduce((n, s) => n + s.questions.length, 0);
}


// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "BREEZY_POLYGLOT_PHRASES", () => BREEZY_POLYGLOT_PHRASES),
  parcelHelpers.export(exports, "canonicalizeBreezyLabel", () => canonicalizeBreezyLabel),
  parcelHelpers.export(exports, "matchesBreezyLabel", () => matchesBreezyLabel),
  parcelHelpers.export(
    exports,
    "buildBreezyPolyglotXpathTextCondition",
    () => buildBreezyPolyglotXpathTextCondition
  );
let BREEZY_POLYGLOT_PHRASES = {
    "Full Name": [
      "Volle naam", "Nombre completo", "Koko nimi", "Prénom et nom", "Vollständiger Name",
      "Full name" /*ja*/, "Full name" /*ko*/, "Volledige naam", "Imię i nazwisko", "Nome completo",
      "Полное имя", "Fullständigt namn",
      "Adı ve Soyadı", "Повне ім’я",
      "Full name" /*zh*/
    ],
    "Email Address": [
      "E-posadres", "Dirección de correo electrónico", "Sähköpostiosoite", "Adresse e-mail",
      "Adresse électronique", "E-Mail-Adresse", "Email address" /*ja*/,
      "Email address" /*ko*/, "E-mailadres", "Adres e-mail", "Endereço de e-mail",
      "Адрес электронной почты",
      "Indirizzo e-mail", "E-postadress", "E-posta Adresi",
      "Адреса електронної пошти",
      "Email address" /*zh*/
    ],
    "Phone Number": [
      "Telefoonnommer", "Número de teléfono", "Puhelinnumero", "N° de téléphone",
      "Telefonnummer", "Phone number" /*ja*/, "Phone number" /*ko*/, "Telefoonnummer",
      "Numer telefonu", "Número de telefone", "Telefone",
      "Номер телефона",
      "Numero di telefono", "Telefon Numarası",
      "Номер телефону",
      "Phone number" /*zh*/
    ],
    "Experience Summary": [
      "Opsomming van ondervinding", "Experiencia Resumen", "Yhteenveto kokemuksesta",
      "Résumé de l’expérience", "Zusammenfassung der Erfahrungen",
      "Experience summary" /*ja*/, "Experience summary" /*ko*/, "Samenvatting ervaring",
      "Podsumowanie doświadczenia", "Resumo de experiência",
      "Краткий обзор опыта работы",
      "Sommario delle Esperienze", "Sammanfattning av arbetslivserfarenheten", "Deneyim Özeti",
      "Короткий опис трудового досвіду",
      "Experience summary" /*zh*/
    ],
    Education: [
      "Opleiding", "Educación", "Koulutus", "Études", "Ausbildung", "Education" /*ja*/, "Education" /*ko*/,
      "Wykształcenie", "Formação", "Educação",
      "Образование", "Studi e formazione",
      "Utbildning", "Eğitim", "Освіта", "Educational background" /*zh*/
    ],
    "Work History": [
      "Werksgeskiedenis", "Historial de trabajo", "Työhistoria", "Antécédents professionnels",
      "Berufslaufbahn", "Work history" /*ja*/, "Work history" /*ko*/, "Loopbaan", "Historia zatrudnienia",
      "Experiência profissional", "Histórico profissional",
      "Опыт работы", "Carriera lavorativa",
      "Jobbhistorik", "İş Geçmişi",
      "Професійна біографія",
      "Work history" /*zh*/
    ],
    "Cover Letter": [
      "Dekbrief", "carta de presentación", "Saatekirje", "Lettre de motivation",
      "Lettre d’accompagnement", "Anschreiben", "Cover letter" /*ja*/,
      "Cover letter" /*ko*/, "Sollicitatiebrief", "List motywacyjny", "Carta de acompanhamento",
      "Carta de apresentação",
      "Сопроводительное письмо",
      "Lettera di accompagnamento", "Personligt brev", "Ön Yazı",
      "Мотиваційний лист",
      "Cover letter" /*zh*/
    ],
    Resume: [
      "Curriculum Vitae", "Currículum", "Ansioluettelo", "Curriculum Vitæ", "Lebenslauf",
      "Resume" /*ja*/, "Resume" /*ko*/, "CV", "Życiorys", "Currículo",
      "Резюме", "Curriculum", "Öz Geçmiş",
      "резюме", "Resume" /*zh*/
    ],
    "Desired Salary": [
      "Verwagte salaris", "Salario deseado", "Toivottu palkka", "Salaire souhaité",
      "Gehaltsvorstelungen", "Desired salary" /*ja*/, "Desired salary" /*ko*/, "Gewenst salaris",
      "Oczekiwane wynagrodzenie", "Pretensão salarial",
      "Желаемая зарплата",
      "Stipendio desiderato", "Önskad lön", "İstenen maaş",
      "Бажана зарплата",
      "Desired salary" /*zh*/
    ],
    "Add Education": [
      "Voeg opleiding by", "Añadir Educación", "Lisää koulutus",
      "Ajouter un cursus d’études", "Ausbildung hinzufügen", "Add education" /*ja*/,
      "Add education" /*ko*/, "Opleiding toevoegen", "Dodaj wykształcenie",
      "Adicionar formação", "Adicionar Educação",
      "Добавить образование",
      "Aggiungi Studi e formazione", "Lägg till utbildning", "Eğitim Ekle",
      "Додати освіту",
      "Add educational background" /*zh*/
    ],
    "Add Position": [
      "Voeg posisie by", "Añadir Posición", "Lisää työpaikka", "Ajouter un poste",
      "Position hinzufügen", "Add position" /*ja*/, "Add position" /*ko*/,
      "Functie toevoegen", "Dodaj stanowisko", "Adicionar cargo",
      "Добавить вакансию",
      "Aggiungi posizione", "Lägg till jobb", "Pozisyon Ekle",
      "Додати посаду",
      "Add position" /*zh*/
    ],
    "Submit Application": [
      "Dien aansoek in", "Enviar solicitud", "Lähetä hakemus", "Soumettre la candidature",
      "Bewerbung übermitteln", "Submit application" /*ja*/,
      "Submit application" /*ko*/, "Sollicitatie verzenden", "Przekaż aplikację",
      "Submeter candidatura", "Enviar candidatura",
      "Отправить заявление кандидата",
      "Invia candidatura", "Skicka in ansökan", "Başvuruyu Gönder",
      "Надіслати заявку кандидата",
      "Submit application" /*zh*/
    ]
  },
  normalizePhrase = text => text.replace(/\s+/g, " ").trim().toLowerCase(),
  canonicalLabelByPhrase = new Map;
for (let[canonicalLabel, translations]of Object.entries(BREEZY_POLYGLOT_PHRASES))
  for (let translation of (canonicalLabelByPhrase.set(normalizePhrase(canonicalLabel), canonicalLabel),
    translations))
    canonicalLabelByPhrase.set(normalizePhrase(translation), canonicalLabel);
function canonicalizeBreezyLabel(label) {
  return canonicalLabelByPhrase.get(normalizePhrase(label)) ?? label
}
function matchesBreezyLabel(label, canonicalLabel) {
  return canonicalizeBreezyLabel(label) === canonicalLabel || normalizePhrase(label) === normalizePhrase(canonicalLabel)
}
function buildBreezyPolyglotXpathTextCondition(canonicalLabel, buildCondition) {
  let phrases = [canonicalLabel, ...BREEZY_POLYGLOT_PHRASES[canonicalLabel] ?? []];
  return phrases.map(buildCondition).join(" or ")
}

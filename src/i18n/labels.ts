import { readCookie } from "../cookies";

/** The app's own labels, in English and Dansk. Content the Teacher writes is never translated. */
export const LANGUAGES = ["en", "da"] as const;
export type Lang = (typeof LANGUAGES)[number];
/** The cookie that keeps the language picked on this device. */
export const LANG_COOKIE = "lang";
/** Each language's name, written in that language: the same whichever labels are showing. */
export const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", da: "Dansk" };

const en = {
  appName: "Biology Companion",
  language: "Language",
  menu: "Menu",
  catalog: "Catalog",
  progress: "Progress",
  myQuestions: "My questions",
  myAccount: "My account",
  signOut: "Sign out",
  assistant: "Assistant",
  media: "Media",
  questionQueue: "Question queue",
  classProgress: "Class progress",
  flaggedAnswers: "Flagged answers",
  subjects: "Subjects",
  welcomeBack: "Welcome back",
  signInToContinue: "Sign in to continue to your biology subjects",
  email: "Email",
  emailPlaceholder: "you@school.edu",
  password: "Password",
  rememberMe: "Remember me",
  signIn: "Sign in",
  forgotPassword: "Forgot password?",
  teacherAccounts: "Teacher accounts",
  teacherAccountsText: "Teachers sign in here to build subjects and see question trends.",
  wrongEmailOrPassword: "That email and password do not match an account.",
  somethingWentWrong: "Something went wrong",
  couldNotLoad: "This page could not load just now. Nothing you typed is lost.",
  couldNotSave: "We could not save just now. What you typed is still here.",
  tryAgain: "Try again",
  notFound: "This page does not exist.",
  level: "Level",
  allLevels: "All levels",
  openSubject: "Open subject",
  module: "Module",
  noModuleSummary: "No description yet.",
  noSubjects: "No subjects are published yet.",
  modules: "Modules",
  noModules: "This subject has no modules yet.",
  subjectTitle: "Subject title",
  levelPlaceholder: "e.g. Year 9 or 1.g",
  createSubject: "Create subject",
  newSubject: "New subject",
  editSubject: "Edit subject",
  saveDraft: "Save draft",
  publish: "Publish",
  published: "Published",
  draft: "Draft",
  moduleName: "Module name",
  moduleSummary: "Summary",
  addModule: "Add module",
  moveUp: "up",
  moveDown: "down",
  move: "Move",
  publishHistory: "Publish history",
  nothingPublished: "Nothing published yet.",
  allSubjects: "All subjects",
  subjectNotPublished: "Students cannot see this subject until you publish it.",
  breadcrumb: "Breadcrumb",
};
export type Labels = typeof en;

const da: Labels = {
  appName: "Biology Companion",
  language: "Sprog",
  menu: "Menu",
  catalog: "Katalog",
  progress: "Fremskridt",
  myQuestions: "Mine spørgsmål",
  myAccount: "Min konto",
  signOut: "Log ud",
  assistant: "Assistent",
  media: "Medier",
  questionQueue: "Spørgsmål",
  classProgress: "Klassens fremskridt",
  flaggedAnswers: "Markerede svar",
  subjects: "Fag",
  welcomeBack: "Velkommen tilbage",
  signInToContinue: "Log ind for at fortsætte til dine biologifag",
  email: "E-mail",
  emailPlaceholder: "dig@skole.dk",
  password: "Adgangskode",
  rememberMe: "Husk mig",
  signIn: "Log ind",
  forgotPassword: "Glemt adgangskode?",
  teacherAccounts: "Lærerkonti",
  teacherAccountsText: "Lærere logger ind her for at bygge fag og se tendenser i spørgsmål.",
  wrongEmailOrPassword: "E-mail og adgangskode passer ikke til en konto.",
  somethingWentWrong: "Noget gik galt",
  couldNotLoad: "Siden kunne ikke indlæses lige nu. Intet af det, du har skrevet, er tabt.",
  couldNotSave: "Vi kunne ikke gemme lige nu. Det, du har skrevet, er her stadig.",
  tryAgain: "Prøv igen",
  notFound: "Siden findes ikke.",
  level: "Niveau",
  allLevels: "Alle niveauer",
  openSubject: "Åbn fag",
  module: "Modul",
  noModuleSummary: "Ingen beskrivelse endnu.",
  noSubjects: "Der er ingen udgivne fag endnu.",
  modules: "Moduler",
  noModules: "Faget har ingen moduler endnu.",
  subjectTitle: "Fagets titel",
  levelPlaceholder: "fx 9. klasse eller 1.g",
  createSubject: "Opret fag",
  newSubject: "Nyt fag",
  editSubject: "Rediger fag",
  saveDraft: "Gem kladde",
  publish: "Udgiv",
  published: "Udgivet",
  draft: "Kladde",
  moduleName: "Modulets navn",
  moduleSummary: "Resumé",
  addModule: "Tilføj modul",
  moveUp: "op",
  moveDown: "ned",
  move: "Flyt",
  publishHistory: "Udgivelseshistorik",
  nothingPublished: "Intet er udgivet endnu.",
  allSubjects: "Alle fag",
  subjectNotPublished: "Eleverne kan ikke se faget, før du udgiver det.",
  breadcrumb: "Brødkrumme",
};

export const LABELS: Record<Lang, Labels> = { en, da };
export const isLang = (v: unknown): v is Lang => LANGUAGES.includes(v as Lang);

/** The language picked on this device, from a Cookie header or document.cookie. */
export function langFromCookies(cookieHeader: string): Lang | undefined {
  const value = readCookie(cookieHeader, LANG_COOKIE);
  return isLang(value) ? value : undefined;
}

/**
 * The chosen language: the signed-in person's, else the one picked on this device, else English.
 * Finding the person may fail (the database is down); then the device's choice still holds, so
 * the friendly message that follows comes in the right language.
 */
export async function languageOf(findPerson: () => Promise<{ language: Lang } | undefined>, fromDevice: string | undefined): Promise<Lang> {
  try {
    const person = await findPerson();
    if (person) return person.language;
  } catch {
    // fall back to the device's choice
  }
  return isLang(fromDevice) ? fromDevice : "en";
}

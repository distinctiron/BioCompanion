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
  classSetup: "Class setup",
  inviteStudents: "Invite students",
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
  createYourClass: "Create your class",
  classSetupIntro: "Set up the class your students will join with a code you hand out.",
  saved: "Saved",
  classProblem: "Give the class a name and a level.",
  classDetails: "Class details",
  className: "Class name",
  classNamePlaceholder: "Year 10 Biology – Group B",
  level: "Level",
  levelPlaceholder: "e.g. Year 9 or 1.g",
  levelHint: "Type any level label; there are no built-in year levels.",
  joining: "Joining",
  joiningCloses: "Joining closes",
  closeJoiningNow: "Close joining now",
  joiningHint: "Closing joining now stops new students joining straight away, whatever the closing date. Only students with the code can join; nobody can sign up openly or choose teacher access.",
  codeGenerated: "A join code is generated when you create the class.",
  save: "Save",
  cancel: "Cancel",
  createClass: "Create class",
  joinCode: "Join code",
  copyCode: "Copy code",
  copyLink: "Copy link",
  copied: "Copied",
  newCode: "New code",
  joinCodeHint: "Students enter this code on the Join class page to get in. Nobody can sign up without it. A new code stops the old one and its link working.",
  joiningClosedAlert: "Joining is closed.",
  changeInClassSetup: "Change this in Class setup",
  inviteLink: "Invite link",
  link: "Link",
  emailInvites: "Email invites",
  studentEmails: "Student emails",
  onePerLine: "One email per line",
  sendInvites: "Send invites",
  sentOne: "Sent 1 invite",
  sentMany: "Sent {n} invites",
  emailsProblem: "Write one valid email on each line.",
  sendProblem: "The invites could not be sent just now. Try again.",
  studentsAlwaysStudents: "Students always join as students. Only you have teacher access.",
  seeWhoJoined: "See who has joined",
  notFound: "This page does not exist.",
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
  classSetup: "Opsætning af klasse",
  inviteStudents: "Inviter elever",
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
  createYourClass: "Opret din klasse",
  classSetupIntro: "Opret den klasse, eleverne melder sig til med en kode, du giver dem.",
  saved: "Gemt",
  classProblem: "Giv klassen et navn og et niveau.",
  classDetails: "Klassens oplysninger",
  className: "Klassens navn",
  classNamePlaceholder: "10. klasse biologi – hold B",
  level: "Niveau",
  levelPlaceholder: "fx 9. klasse eller 1.g",
  levelHint: "Skriv en vilkårlig betegnelse for niveau; der er ingen faste årgange.",
  joining: "Tilmelding",
  joiningCloses: "Tilmelding lukker",
  closeJoiningNow: "Luk tilmelding nu",
  joiningHint: "Lukker du tilmelding nu, kan nye elever ikke melde sig til med det samme, uanset lukkedato. Kun elever med koden kan melde sig til; ingen kan tilmelde sig frit eller vælge lærer-adgang.",
  codeGenerated: "En tilmeldingskode laves, når du opretter klassen.",
  save: "Gem",
  cancel: "Annuller",
  createClass: "Opret klasse",
  joinCode: "Tilmeldingskode",
  copyCode: "Kopiér kode",
  copyLink: "Kopiér link",
  copied: "Kopieret",
  newCode: "Ny kode",
  joinCodeHint: "Eleverne skriver koden på siden Tilmeld klasse for at komme ind. Ingen kan tilmelde sig uden den. En ny kode stopper den gamle og dens link.",
  joiningClosedAlert: "Tilmelding er lukket.",
  changeInClassSetup: "Ret det i Opsætning af klasse",
  inviteLink: "Invitationslink",
  link: "Link",
  emailInvites: "Invitationer på e-mail",
  studentEmails: "Elevernes e-mails",
  onePerLine: "Én e-mail pr. linje",
  sendInvites: "Send invitationer",
  sentOne: "1 invitation sendt",
  sentMany: "{n} invitationer sendt",
  emailsProblem: "Skriv én gyldig e-mail på hver linje.",
  sendProblem: "Invitationerne kunne ikke sendes lige nu. Prøv igen.",
  studentsAlwaysStudents: "Elever tilmelder sig altid som elever. Kun du har lærer-adgang.",
  seeWhoJoined: "Se hvem der er kommet med",
  notFound: "Siden findes ikke.",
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

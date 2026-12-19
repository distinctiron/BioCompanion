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
  continueAsStudent: "Continue as student",
  signInWithPasskey: "Sign in with a passkey",
  notSignedInPasskey: "You are not signed in. Only a passkey registered to the teacher account can sign in.",
  lostDevice: "Lost your device?",
  recoveryExplained: "We email a recovery link to the teacher's address. It works once, for 30 minutes, and only lets you register a new passkey.",
  emailRecoveryLink: "Email me a recovery link",
  recoverySent: "A recovery link is on its way to the teacher's email.",
  tooManyRecoveryRequests: "Too many recovery links were asked for. Try again in an hour.",
  passkeys: "Passkeys",
  passkeysIntro: "You sign in only with a passkey: your fingerprint, face or device PIN. There is no password. Every passkey added or removed is announced to your email.",
  registerPasskey: "Register a passkey",
  registerNewPasskey: "Register a new passkey",
  registerPasskeyText: "Use your fingerprint, face or device PIN on this device. This passkey is how you sign in as the teacher; there is no password.",
  namePasskey: "Name this passkey",
  namePasskeyPlaceholder: "e.g. Work laptop",
  passkeyRegistered: "Passkey registered. Sign in with it on the sign-in page.",
  addSecondPasskey: "Add a second passkey on another device, so losing one device does not lock you out.",
  goToSignIn: "Go to sign in",
  linkNoLongerWorks: "This link no longer works",
  linkNoLongerWorksText: "A link works only once, and a recovery link only for 30 minutes. Ask for a new recovery link on the sign-in page.",
  passkeyNotMade: "No passkey was registered. Try again.",
  addPasskey: "Add a passkey",
  passkeyAdded: "Passkey added.",
  yourPasskeys: "Your passkeys",
  added: "Added",
  lastUsed: "last used",
  neverUsed: "never used",
  remove: "Remove",
  noPasskeysYet: "No passkeys yet.",
  passkeyRemoved: "Passkey removed. It can no longer sign in.",
  onlyPasskeyKept: "This is your only passkey, so it stays. Add another one first.",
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
  continueAsStudent: "Fortsæt som elev",
  signInWithPasskey: "Log ind med en adgangsnøgle",
  notSignedInPasskey: "Du er ikke logget ind. Kun en adgangsnøgle, der er registreret til lærerkontoen, kan logge ind.",
  lostDevice: "Mistet din enhed?",
  recoveryExplained: "Vi sender et gendannelseslink til lærerens e-mail. Det virker én gang, i 30 minutter, og lader dig kun registrere en ny adgangsnøgle.",
  emailRecoveryLink: "Send mig et gendannelseslink",
  recoverySent: "Et gendannelseslink er på vej til lærerens e-mail.",
  tooManyRecoveryRequests: "Der er bedt om for mange gendannelseslinks. Prøv igen om en time.",
  passkeys: "Adgangsnøgler",
  passkeysIntro: "Du logger kun ind med en adgangsnøgle: dit fingeraftryk, ansigt eller enhedens PIN. Der er ingen adgangskode. Hver adgangsnøgle, der tilføjes eller fjernes, meldes til din e-mail.",
  registerPasskey: "Registrer en adgangsnøgle",
  registerNewPasskey: "Registrer en ny adgangsnøgle",
  registerPasskeyText: "Brug dit fingeraftryk, ansigt eller enhedens PIN på denne enhed. Med denne adgangsnøgle logger du ind som lærer; der er ingen adgangskode.",
  namePasskey: "Navngiv denne adgangsnøgle",
  namePasskeyPlaceholder: "f.eks. Arbejdscomputer",
  passkeyRegistered: "Adgangsnøglen er registreret. Log ind med den på log ind-siden.",
  addSecondPasskey: "Tilføj en ekstra adgangsnøgle på en anden enhed, så du ikke bliver lukket ude, hvis du mister en enhed.",
  goToSignIn: "Gå til log ind",
  linkNoLongerWorks: "Dette link virker ikke længere",
  linkNoLongerWorksText: "Et link virker kun én gang, og et gendannelseslink kun i 30 minutter. Bed om et nyt gendannelseslink på log ind-siden.",
  passkeyNotMade: "Ingen adgangsnøgle blev registreret. Prøv igen.",
  addPasskey: "Tilføj en adgangsnøgle",
  passkeyAdded: "Adgangsnøglen er tilføjet.",
  yourPasskeys: "Dine adgangsnøgler",
  added: "Tilføjet",
  lastUsed: "sidst brugt",
  neverUsed: "aldrig brugt",
  remove: "Fjern",
  noPasskeysYet: "Ingen adgangsnøgler endnu.",
  passkeyRemoved: "Adgangsnøglen er fjernet. Den kan ikke længere logge ind.",
  onlyPasskeyKept: "Dette er din eneste adgangsnøgle, så den bliver. Tilføj en anden først.",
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

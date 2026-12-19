import { createHash, randomBytes } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
} from "@simplewebauthn/server";
import { newId, type Database } from "./db/database";
import { people, type Person } from "./people";
import type { Email } from "./server/outside/email";

/** Where the app is reached on this request: links point here and passkeys are bound to it. */
export type Site = { origin: string };

export type TeacherAccountDeps = {
  db: Database;
  email: Email;
  /** TEACHER_EMAIL (in check mode, the seeded Teacher's address). */
  teacherEmail: string;
  now?: () => Date;
};

const MINUTE = 60_000;
/** How long the first-start setup link works. */
const SETUP_LINK_LIFE = 24 * 60 * MINUTE;

/** How long a recovery link works. */
const RECOVERY_LINK_LIFE = 30 * MINUTE;
/** At most this many recovery links are sent within an hour. */
const RECOVERY_PER_HOUR = 3;

/** How long a sign-in or registration has to answer its challenge. */
const CHALLENGE_LIFE = 5 * MINUTE;

/** One of the Teacher's passkeys, as the Teacher sees it listed. */
export type Passkey = { id: string; name: string; addedAt: Date; lastUsedAt: Date | null };

/** Who is registering a passkey: someone holding a setup or recovery link, or the signed-in Teacher. */
export type Registrant = { link: string } | { person: Person };
/** A passkey's id has the shape of a UUID; anything else is turned away before the database sees it. */
const isPasskeyId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export type Refusal = { ok: false; reason: "link-not-valid" | "not-allowed" | "not-verified" };

const rpId = (site: Site) => new URL(site.origin).hostname;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * The one Teacher account (ADR 0003): passkeys only, no password and no other way in.
 * Everything about it lives here: the first-start setup link, recovery links, registering,
 * signing in with, listing and removing passkeys, and the email notice each change sends.
 */
export function teacherAccount({ db, email, teacherEmail, now = () => new Date() }: TeacherAccountDeps) {
  const teacher = (): Promise<Person> =>
    people(db).findOrCreate({ email: teacherEmail, name: "Teacher", role: "Teacher" });

  /** Makes a single-use link and returns its token; null when a setup link already exists. */
  async function makeLink(person: Person, purpose: "setup" | "recovery", life: number): Promise<string | null> {
    const token = randomBytes(32).toString("base64url");
    const at = now();
    const rows = await db.query(
      `INSERT INTO teacher_links (id, person_id, purpose, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING RETURNING id`,
      [newId(), person.id, purpose, hash(token), at, new Date(at.getTime() + life)],
    );
    return rows.length ? token : null;
  }

  /** The person a link lets register a passkey, when it is unused and has not run out. */
  async function linkHolder(token: string): Promise<Person | undefined> {
    const row = (
      await db.query<{ person_id: string }>(
        "SELECT person_id FROM teacher_links WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2",
        [hash(token), now()],
      )
    )[0];
    return row ? people(db).byId(row.person_id) : undefined;
  }

  async function registrant(who: Registrant): Promise<Person | Refusal> {
    if ("link" in who) return (await linkHolder(who.link)) ?? { ok: false, reason: "link-not-valid" };
    return who.person.role === "Teacher" ? who.person : { ok: false, reason: "not-allowed" };
  }

  async function newChallenge(purpose: "register" | "sign-in", personId: string | null, challenge: string) {
    const at = now();
    await db.query("DELETE FROM passkey_challenges WHERE expires_at <= $1", [at]);
    await db.query("INSERT INTO passkey_challenges (challenge, purpose, person_id, expires_at) VALUES ($1, $2, $3, $4)", [
      challenge,
      purpose,
      personId,
      new Date(at.getTime() + CHALLENGE_LIFE),
    ]);
  }

  /** Takes a challenge back, once: true when it was handed out for this purpose and person and is still good. */
  async function takeChallenge(challenge: string, purpose: "register" | "sign-in", personId: string | null): Promise<boolean> {
    const rows = await db.query<{ person_id: string | null }>(
      "DELETE FROM passkey_challenges WHERE challenge = $1 AND purpose = $2 AND expires_at > $3 RETURNING person_id",
      [challenge, purpose, now()],
    );
    return rows.length === 1 && rows[0].person_id === personId;
  }

  const challengeOf = (clientDataJSON: string): string => {
    try {
      return String(JSON.parse(Buffer.from(clientDataJSON, "base64url").toString("utf8")).challenge ?? "");
    } catch {
      return "";
    }
  };

  async function passkeysOf(personId: string) {
    return db.query<{ id: string; credential_id: string; name: string; created_at: Date; last_used_at: Date | null; transports: string }>(
      "SELECT id, credential_id, name, created_at, last_used_at, transports FROM passkeys WHERE person_id = $1 ORDER BY created_at",
      [personId],
    );
  }

  async function hasPasskey(personId: string, passkeyId: string): Promise<boolean> {
    if (!isPasskeyId(passkeyId)) return false;
    return (await db.query("SELECT 1 FROM passkeys WHERE id = $1 AND person_id = $2", [passkeyId, personId])).length === 1;
  }

  async function notify(person: Person, subject: string, text: string) {
    await email.send({ to: person.email, subject, text });
  }

  const linkUrl = (site: Site, token: string) => `${site.origin}/passkeys/new?link=${token}`;

  return {
    /** The options a browser needs to sign in with any passkey it holds for this app. */
    async signInOptions(site: Site): Promise<PublicKeyCredentialRequestOptionsJSON> {
      const options = await generateAuthenticationOptions({ rpID: rpId(site), userVerification: "required" });
      await newChallenge("sign-in", null, options.challenge);
      return options;
    },

    /**
     * Signs in with a passkey: only a registered passkey, answering a challenge this app handed
     * out (once), on this site, lets anyone in. There is no other way into the Teacher account.
     */
    async signIn(response: AuthenticationResponseJSON, site: Site): Promise<{ ok: true; person: Person; passkeyId: string } | { ok: false }> {
      const refused = { ok: false } as const;
      const challenge = challengeOf(response?.response?.clientDataJSON ?? "");
      if (!challenge || typeof response.id !== "string") return refused;
      const key = (
        await db.query<{ id: string; person_id: string; public_key: string; counter: string; transports: string }>(
          "SELECT id, person_id, public_key, counter, transports FROM passkeys WHERE credential_id = $1",
          [response.id],
        )
      )[0];
      if (!(await takeChallenge(challenge, "sign-in", null)) || !key) return refused;
      let verified;
      try {
        verified = await verifyAuthenticationResponse({
          response,
          expectedChallenge: challenge,
          expectedOrigin: site.origin,
          expectedRPID: rpId(site),
          requireUserVerification: true,
          credential: {
            id: response.id,
            publicKey: new Uint8Array(Buffer.from(key.public_key, "base64url")),
            counter: Number(key.counter),
          },
        });
      } catch {
        return refused;
      }
      if (!verified.verified) return refused;
      await db.query("UPDATE passkeys SET counter = $2, last_used_at = $3 WHERE id = $1", [key.id, verified.authenticationInfo.newCounter, now()]);
      const person = await people(db).byId(key.person_id);
      if (!person || person.role !== "Teacher") return refused;
      return { ok: true, person, passkeyId: key.id };
    },

    /** True while the passkey a session was signed in with is still registered to that person. */
    sessionHolds: hasPasskey,

    /**
     * Emails the Teacher's address a recovery link: single use, for 30 minutes, and good only for
     * registering a new passkey. Nobody needs to say who they are; the link only ever goes to that address.
     */
    async requestRecovery(site: Site): Promise<"sent" | "too-many"> {
      const person = await teacher();
      const hourAgo = new Date(now().getTime() - 60 * MINUTE);
      const [{ n }] = await db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM teacher_links WHERE purpose = 'recovery' AND person_id = $1 AND created_at > $2",
        [person.id, hourAgo],
      );
      if (n >= RECOVERY_PER_HOUR) return "too-many";
      const token = (await makeLink(person, "recovery", RECOVERY_LINK_LIFE))!;
      await notify(
        person,
        "Your Biology Companion recovery link",
        `Someone asked to recover your Biology Companion account. This link lets you register a new passkey, and nothing else:\n\n${linkUrl(site, token)}\n\nIt works once, for 30 minutes. If you did not ask for it, ignore this email: nobody can use your account without it.`,
      );
      return "sent";
    },

    /** The Teacher's passkeys, oldest first. */
    async passkeys(person: Person): Promise<Passkey[]> {
      if (person.role !== "Teacher") return [];
      return (await passkeysOf(person.id)).map((p) => ({ id: p.id, name: p.name, addedAt: new Date(p.created_at), lastUsedAt: p.last_used_at ? new Date(p.last_used_at) : null }));
    },

    /**
     * Removes one of the Teacher's passkeys (a lost device's, say): it can no longer sign in and the
     * sessions it opened end. The removal is announced by email. The only passkey left is kept.
     */
    async remove(person: Person, passkeyId: string): Promise<"removed" | "last" | "not-found"> {
      if (person.role !== "Teacher" || !isPasskeyId(passkeyId)) return "not-found";
      const rows = await db.query<{ name: string }>(
        `DELETE FROM passkeys WHERE id = $1 AND person_id = $2
           AND (SELECT count(*) FROM passkeys WHERE person_id = $2) > 1
         RETURNING name`,
        [passkeyId, person.id],
      );
      if (!rows.length) return (await hasPasskey(person.id, passkeyId)) ? "last" : "not-found";
      await notify(
        person,
        "A passkey was removed from your Biology Companion account",
        `The passkey "${rows[0].name}" was removed from your Biology Companion account on ${now().toUTCString()}. It can no longer sign in.\n\nIf this was not you, request a recovery link on the sign-in page.`,
      );
      return "removed";
    },

    /** True when a setup or recovery link would still let a passkey be registered. */
    async linkWorks(token: string): Promise<boolean> {
      return Boolean(await linkHolder(token));
    },

    /** The options a browser needs to make a new passkey, for a link holder or the signed-in Teacher. */
    async registrationOptions(
      who: Registrant,
      site: Site,
    ): Promise<{ ok: true; options: PublicKeyCredentialCreationOptionsJSON } | Refusal> {
      const person = await registrant(who);
      if ("ok" in person) return person;
      const options = await generateRegistrationOptions({
        rpName: "Biology Companion",
        rpID: rpId(site),
        userID: Buffer.from(person.id),
        userName: person.email,
        userDisplayName: person.name,
        attestationType: "none",
        excludeCredentials: (await passkeysOf(person.id)).map((p) => ({ id: p.credential_id })),
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
      });
      await newChallenge("register", person.id, options.challenge);
      return { ok: true, options };
    },

    /**
     * Keeps the new passkey the browser made, and announces it by email. A link is used up by it;
     * the link does nothing else (it signs nobody in).
     */
    async register(who: Registrant, response: RegistrationResponseJSON, site: Site, name?: string): Promise<{ ok: true } | Refusal> {
      const person = await registrant(who);
      if ("ok" in person) return person;
      const challenge = challengeOf(response?.response?.clientDataJSON ?? "");
      let verified;
      try {
        verified = await verifyRegistrationResponse({
          response,
          expectedChallenge: challenge,
          expectedOrigin: site.origin,
          expectedRPID: rpId(site),
          requireUserVerification: true,
        });
      } catch {
        return { ok: false, reason: "not-verified" };
      }
      if (!verified.verified || !verified.registrationInfo) return { ok: false, reason: "not-verified" };
      if (!(await takeChallenge(challenge, "register", person.id))) return { ok: false, reason: "not-verified" };
      if ("link" in who) {
        const used = await db.query(
          "UPDATE teacher_links SET used_at = $2 WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2 RETURNING id",
          [hash(who.link), now()],
        );
        if (!used.length) return { ok: false, reason: "link-not-valid" };
      }
      const { credential } = verified.registrationInfo;
      const count = (await passkeysOf(person.id)).length;
      const label = name?.trim().slice(0, 60) || `Passkey ${count + 1}`;
      await db.query(
        `INSERT INTO passkeys (id, person_id, credential_id, public_key, counter, transports, name, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [newId(), person.id, credential.id, Buffer.from(credential.publicKey).toString("base64url"), credential.counter, (credential.transports ?? []).join(","), label, now()],
      );
      await notify(
        person,
        "A passkey was added to your Biology Companion account",
        `A new passkey, "${label}", was added to your Biology Companion account on ${now().toUTCString()}.\n\nIf this was not you, sign in with another passkey and remove it at once, or request a recovery link on the sign-in page.`,
      );
      return { ok: true };
    },

    /**
     * On first start: emails the Teacher's address a link to register the first passkey. Sent once;
     * when sending fails, the link is dropped again, so the next try makes a new one and sends it.
     */
    async firstStart(site: Site): Promise<void> {
      const person = await teacher();
      if ((await passkeysOf(person.id)).length) return;
      const token = await makeLink(person, "setup", SETUP_LINK_LIFE);
      if (!token) return;
      try {
        await notify(
          person,
          "Set up your passkey for Biology Companion",
          `Biology Companion is ready. Register the passkey you will sign in with (fingerprint, face or device PIN):\n\n${linkUrl(site, token)}\n\nThe link works once, for 24 hours. Then add a second passkey on another device, so losing one device does not lock you out.`,
        );
      } catch (e) {
        await db.query("DELETE FROM teacher_links WHERE token_hash = $1 AND used_at IS NULL", [hash(token)]);
        throw e;
      }
    },
  };
}

export type TeacherAccount = ReturnType<typeof teacherAccount>;

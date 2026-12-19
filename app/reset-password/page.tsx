import { labels } from "@/i18n/server";
import { PublicPage } from "@/ui/PublicPage";
import { NewPasswordForm } from "./NewPasswordForm";

/** Where a password reset link leads: the Student chooses a new password. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { lang, t } = await labels();
  const { token } = await searchParams;
  return (
    <PublicPage lang={lang} heading={t.chooseNewPassword}>
      <section className="card">
        <NewPasswordForm lang={lang} token={token ?? ""} />
      </section>
    </PublicPage>
  );
}

import { JoinClass } from "../JoinClass";

/** An Invite link: JoinClass with its Join code filled in and checked. */
export default async function InviteLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <JoinClass code={decodeURIComponent(code)} />;
}

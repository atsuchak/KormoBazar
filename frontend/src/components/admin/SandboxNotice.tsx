/** Belongs to every list of payouts as long as PayoutService only records them. */
export function SandboxNotice() {
  return <p className="px-4 pb-3 leading-5 text-amber-800">Sandbox: payouts are recorded, not sent</p>;
}

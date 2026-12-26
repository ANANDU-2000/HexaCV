/**
 * The address for payment help, from VITE_SUPPORT_EMAIL. Without one, say so
 * instead of pointing people at a channel that doesn't exist.
 */
export const SUPPORT_EMAIL: string = import.meta.env.VITE_SUPPORT_EMAIL ?? "";

export default function SupportEmail() {
  return SUPPORT_EMAIL ? (
    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary underline">
      {SUPPORT_EMAIL}
    </a>
  ) : (
    <>our support address (to be published before paid plans open)</>
  );
}

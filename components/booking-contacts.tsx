import { getTranslations } from "next-intl/server";

type Contact = { name: string; email: string | null; phone: string | null; whatsapp: string | null };

/** Přesné místo srazu a kontakt na druhou stranu potvrzené rezervace. */
export async function BookingContacts({ meetingPoint, heading, contact }: { meetingPoint: string; heading: string; contact: Contact }) {
  const t = await getTranslations("booking");
  return (
    <div className="card space-y-2" data-testid="contacts">
      <h2>{t("meetingPoint")}</h2>
      <p>{meetingPoint}</p>
      <h2 className="pt-2">{heading}</h2>
      <p>
        <b>{contact.name}</b>
      </p>
      <ul className="text-sm">
        {contact.email && (
          <li>
            {t("email")}: <a href={`mailto:${contact.email}`}>{contact.email}</a>
          </li>
        )}
        {contact.phone && (
          <li>
            {t("phone")}: <a href={`tel:${contact.phone}`}>{contact.phone}</a>
          </li>
        )}
        {contact.whatsapp && (
          <li>
            WhatsApp: <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`}>{contact.whatsapp}</a>
          </li>
        )}
      </ul>
    </div>
  );
}

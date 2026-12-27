# CraftFlow

Tržište majstora u Hrvatskoj. Kupac pošalje jedan upit u krugu, majstori koji se sami registriraju odgovore ponudom, kupac odabere.

## Pokretanje

```bash
npm install
npm run dev
```

Aplikacija sluša na portu 8080. Bez `DATABASE_URL` koristi ugrađenu bazu. Na poslužitelju postavi `DATABASE_URL` (Postgres/Neon) i, po želji, `RESEND_API_KEY` za e-poštu te Stripe ključeve za pretplatu.
